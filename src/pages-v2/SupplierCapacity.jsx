/** @import React from 'react' */
import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import TermLabel from '@components/ui-v2/TermLabel';
import { useSearchParams } from 'react-router-dom';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import { OrderNotFound, PoFilterBanner, usePoDrillFilter } from './orders/PoDrillFilter';
import PageMetaLine from '@components/ui-v2/PageMetaLine';
import SampleDataBadge from '@components/ui-v2/SampleDataBadge';
import SubTabs from '@components/ui-v2/SubTabs';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import WeekGrid from '@components/ui-v2/WeekGrid';
import GroupedNumberInput from '@components/ui-v2/GroupedNumberInput';
import { useWeekGridView } from '@components/ui-v2/weekGridView';
import LoadingState from '@components/ui-v2/LoadingState';
import ErrorState from '@components/ui-v2/ErrorState';
import EmptyState from '@components/ui-v2/EmptyState';
import NoSupplierIdentity from '@components/ui-v2/NoSupplierIdentity';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { useToast } from '@hooks/useToast';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { formatDate, formatDateTime } from '@lib/format';
import { useCapacityDecisions, useCapacityHeadsUp, useCapacityPlans } from '@services/query/hooks';
import { useCapacityMonthCommand } from '@services/query/commandHooks';
/** @import { CapacityPlan, CapacityReason } from '@services/data/types' */
/** @import { CapacityRefusal } from '@services/transitions/capacityRules' */
import { useActiveReasonCodes, useReasonLabel } from './admin/reasonCodeDisplay';
import { shortfallReasonNeedsNote } from '@services/transitions/reasonCodes';
import {
  capacitySubmissionRefusal,
  ltpCapacityLevel,
  planStatus
} from '@services/transitions/capacityRules';
import { readStockNumber } from '@services/transitions/inventoryRules';
import {
  capacityMonthRefusal,
  isMonthlyEntryMonth,
  mondaysOfMonth
} from '@services/transitions/capacityHeadsUpRules';
import { isoWeek } from '@services/engine/dates';
import {
  CapacityStatusPill,
  LtpCheckPill,
  inputClass,
  inventoryNow,
  ltpSeverity,
  qty,
  useInventoryRunner
} from './inventory/inventoryDisplay';
import { ReEntryPill, usePlanningGroupLabel } from './inventory/planningGroupDisplay';
import {
  capacityDraftKey,
  clearCapacityDraft,
  readCapacityDraft,
  saveCapacityDraft
} from './inventory/capacityDraft';

// ─────────────────────────────────────────────────────────────────────────────
// SUPPLIER CAPACITY CONFIRMATION — REQ-E08-04.
//
// Per material group, 13 weekly buckets: PTI's demand beside the capacity the
// supplier allocates, with optional upside (BR-05). A week below demand needs a
// starter reason, and Force Majeure, Discontinued and Other need a note
// (BR-04, AC-02, CAP-D8; `reasonCodes.js`). The form mirrors the
// rule so the supplier sees why Submit is not ready; the verb's policy decides.
//
// BL-133 (ENG-D18) — the week's demand IS the group's LTP (the current
// forecast for the group's materials, summed; owner, 2026-09-29), so the
// reason rule and the LTP flag read one number. Beside it, BE (capacity +
// additional capacity, derived from what is typed): amber above the
// capacity, red above BE. Capacity is confirmed here BEFORE the LTP is submitted on
// Forecast & commitments (ENG-D19).
//
// Material C5 (MR-8 BR-04, BR-05) — the tabs are PLANNING groups, named from
// the planning group store. A week a planning-group move touched reads "Needs
// re-entry": the supplier confirms it again by submitting the group.
//
// CAP-3 BR-03 (BL-172, CAP-D1) — an amber week (LTP above allocated, within
// BE) offers "Confirm additional capacity" in its Additional capacity cell
// (weekly view only; Monthly is read only). The confirmation rides the same
// `t_capacity_submit` as the figures, as `upsideConfirmed: true` on the week —
// no new verb — and is sent only for a week that is amber when submitted.
// Changing the additional capacity clears it: a new figure is a new promise.
//
// INV-D8 (Inventory UX P-07) — when PTI accepts the additional capacity on a
// week, that week reads "PTI accepted your additional capacity on <date>", read
// only, in a "PTI's decision" row shown only when the group has one. The read
// is narrowed to the supplier's own decisions; the entry flow is unchanged.
//
// INV-D2 (BL-65, Inventory UX S-05) — capacity stays one value per week. Under
// the Allocated label, "Copy W36 to all weeks" copies the FIRST week's figure
// into the other weeks of that row (never into a month column: a weekly figure
// is not a monthly total), in the form only: nothing is sent until Submit, which
// runs the same verb and rules (a week now below the LTP still needs a reason).
// The Additional capacity row has no copy. Both rows have "Clear all", which
// empties every editable cell of the row, weeks and months, in the form only.
// Weekly view only, and only while the seat can submit.
//
// MONTHS IN THE GRID (owner decision, supersedes CAP-2 BR-05 "Monthly is read
// only" for the later months, and the separate "capacity by month" form of
// PEX-4 / BL-269): the months the weekly entry does not cover are columns of
// this one table, after the weeks. One Submit sends the weeks through
// `submitCapacity` and any typed months through the monthly verb; no month typed
// means no monthly call. If the weekly call fails nothing more is sent; if only
// the monthly call fails the weeks stay submitted and the month shows why.
//
// SAVE AS DRAFT — every unsaved edit is kept in this browser per supplier and
// planning group (`capacityDraft.js`). A draft dispatches nothing.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @typedef {object} WeekDraft
 * @property {string} allocated
 * @property {string} upside
 * @property {boolean} upsideConfirmed CAP-3 BR-03 — the supplier confirms an amber week's additional capacity.
 * @property {CapacityReason | ''} reason
 * @property {string} note
 */

/**
 * @param {CapacityPlan} plan
 * @returns {WeekDraft[]}
 */
const draftFrom = (plan) =>
  plan.weeks.map((w) => ({
    allocated: w.entry ? String(w.entry.allocated) : '',
    upside: w.entry?.upside !== undefined ? String(w.entry.upside) : '',
    upsideConfirmed: w.entry?.upsideConfirmed === true,
    reason: w.entry?.reason ?? '',
    note: w.entry?.note ?? ''
  }));

/** @typedef {{ allocated: string; upside: string }} MonthDraft */
/** @type {MonthDraft} */
const BLANK_MONTH = { allocated: '', upside: '' };

/**
 * One later month, as the table draws it.
 * @typedef {object} LaterMonth
 * @property {string} month YYYY-MM
 * @property {string} range `W50-W53`, the Mondays outside the weekly horizon
 * @property {number} demand The LTP of those weeks
 * @property {MonthDraft} submitted What is in force for the month now
 */

/**
 * @param {readonly LaterMonth[]} months
 * @returns {Record<string, MonthDraft>}
 */
const monthsFrom = (months) => Object.fromEntries(months.map((m) => [m.month, { ...m.submitted }]));

/**
 * `Dec 2026` for a `YYYY-MM`.
 * @param {string} month
 * @param {string} lang
 */
const monthLabel = (month, lang) => {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(lang.startsWith('id') ? 'id-ID' : 'en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(Date.UTC(y, m - 1, 1));
};

/**
 * CAP-1 C-03 — which field of the named week a refusal sends the supplier to.
 * @type {Partial<Record<CapacityRefusal, 'allocated' | 'reason' | 'note'>>}
 */
const REFUSAL_TARGET = {
  missingWeek: 'allocated',
  invalidQuantity: 'allocated',
  reasonRequired: 'reason',
  noteRequired: 'note'
};

// C-01 — a 96 px, right-aligned number input inside the 112 px week column.
const gridInputClass = `${inputClass.replace('w-full', 'w-[96px]')} text-right`;

// BL-186 — the reason select and its note in compact text. Its cell is at least 128 px, so a
// week that shows the select grows to 144 px (the other weeks stay 112 px,
// W1-Q1) and "Force Majeure" or "Keadaan kahar" reads in full.
const compactFieldClass = inputClass.replace('px-3', 'pl-2 pr-1').replace('text-sm', 'text-xs');
const REASON_CELL = 'space-y-1 min-w-[128px]';

// CAP-2 BR-01 — the page key the Weekly/Monthly choice is remembered under.
const VIEW_KEY = 'supplierCapacity';

// Stands in for the week while the sentence is translated, so the translated
// string itself stays unchanged and the week can be drawn as a button.
const WEEK_SLOT = '\u2063week\u2063';

/**
 * CAP-1 C-03 — the refusal sentence, with its week as a button that scrolls to
 * that week's column and focuses the field the refusal is about.
 * @type {React.FC<{ refusalKey: string; week?: string; target?: 'allocated' | 'reason' | 'note' }>}
 */
const RefusalLine = ({ refusalKey, week, target }) => {
  const { t } = useTranslation();
  const label = week ? formatDate(week) : '';
  const parts = t(refusalKey, { week: WEEK_SLOT }).split(WEEK_SLOT);
  if (!week || !target || parts.length !== 2) return <>{t(refusalKey, { week: label })}</>;
  const go = () => {
    const el = document.getElementById(`capacity-${target}-input-${week}`);
    if (!el) return;
    el.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    el.focus();
  };
  return (
    <>
      {parts[0]}
      <button
        type="button"
        onClick={go}
        data-testid="capacity-refusal-week"
        className="underline underline-offset-2 hover:text-action-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-action rounded-sm"
      >
        <Data className="text-warning-hover">{label}</Data>
      </button>
      {parts[1]}
    </>
  );
};

/** @type {React.FC} */
const SupplierCapacity = () => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const groupLabel = usePlanningGroupLabel();
  // BL-32 — the administrator's list in force: only active codes are offered.
  const capacityReasons = useActiveReasonCodes('capacityShortfall');
  const reasonLabel = useReasonLabel();
  const { identity } = useCurrentIdentity();
  const plansQuery = useCapacityPlans();
  const decisionsQuery = useCapacityDecisions();
  const headsQuery = useCapacityHeadsUp();
  const monthCommand = useCapacityMonthCommand();
  const confirm = useVerbAvailability('capacity:confirm');
  const { run, pending } = useInventoryRunner();
  const [params] = useSearchParams();
  // Deep-link read: `?group=<planningGroupId>` (one-shot, like the material
  // params elsewhere) pre-selects the group for "capacity confirmations due".
  const [group, setGroup] = useState(/** @type {string | null} */ (params.get('group')));
  const [draft, setDraft] = useState(/** @type {WeekDraft[]} */ ([]));
  const [monthDraft, setMonthDraft] = useState(/** @type {Record<string, MonthDraft>} */ ({}));
  // What was last kept (submitted, or saved as a draft), as a string, so "unsaved edits" is a comparison.
  const [kept, setKept] = useState('');
  const [draftInfo, setDraftInfo] = useState(
    /** @type {{ savedAt: string; newer: boolean } | null} */ (null)
  );
  const [draftProblem, setDraftProblem] = useState(
    /** @type {'' | 'unreadable' | 'refused'} */ ('')
  );
  const [monthError, setMonthError] = useState(
    /** @type {{ month: string; text: string } | null} */ (null)
  );
  // CAP-2 BR-05 — Monthly is read only, so the refusal's week is not a link there.
  const [gridView, setGridView] = useWeekGridView(VIEW_KEY);
  // After the weeks are submitted without the months, the callout says what is next.
  const [weeksJustSent, setWeeksJustSent] = useState(false);
  const nowIso = inventoryNow();
  const crumb = [t('hub.nav.section.planning'), t('inv.capacity.sup.title')];

  const plans = useMemo(() => plansQuery.data?.items ?? [], [plansQuery.data]);
  // ── REQ-E07-03 BR-05 / AC-04 ──────────────────────────────────────────────
  // Arriving from one order selects that order's material group. The WEEK ROWS
  // are NOT filtered, and that is deliberate: this surface SUBMITS the horizon,
  // and `capacitySubmissionRefusal` requires every week of it — a form showing
  // three of thirteen weeks would be a form that cannot be submitted. So the
  // order's delivery weeks are MARKED instead, and the banner says so.
  const drill = usePoDrillFilter();
  const drillGroup =
    drill.kind === 'filtered' && drill.groups !== null && drill.groups.length > 0
      ? drill.groups[0]
      : null;
  const drillWeeks = drill.kind === 'filtered' ? drill.weeks : null;
  const plan = plans.find((p) => p.planningGroupId === (group ?? drillGroup)) ?? plans[0] ?? null;

  // The months after the weekly horizon that are entered by month, each with the
  // weeks it covers outside the horizon (a month that starts inside the 13 weeks
  // covers only its later Mondays: Nov reads `W49`).
  const laterMonths = useMemo(() => {
    if (!plan) return /** @type {LaterMonth[]} */ ([]);
    const horizon = plan.weeks.map((w) => w.week);
    const row = (headsQuery.data?.items ?? []).find(
      (r) => r.supplierId === plan.supplierId && r.planningGroupId === plan.planningGroupId
    );
    return (row?.months ?? [])
      .filter((m) => isMonthlyEntryMonth(m.month, horizon))
      .map((m) => {
        const all = mondaysOfMonth(m.month, horizon[0]);
        const outside = all.filter((d) => !horizon.includes(d));
        const inside = plan.weeks
          .filter((w) => all.includes(w.week))
          .reduce((n, w) => n + w.demand, 0);
        const first = outside[0] ? `W${isoWeek(outside[0])}` : '';
        const last = outside.length > 1 ? `W${isoWeek(outside[outside.length - 1])}` : '';
        return {
          month: m.month,
          range: last ? `${first}-${last}` : first,
          demand: Math.max(0, m.demand - inside),
          submitted: {
            allocated: m.source === 'monthly' && m.capacity !== null ? String(m.capacity) : '',
            upside:
              m.source === 'monthly' && m.be !== null && m.capacity !== null && m.be > m.capacity
                ? String(m.be - m.capacity)
                : ''
          }
        };
      });
  }, [plan, headsQuery.data]);

  const draftKey = plan ? capacityDraftKey(plan.supplierId, plan.planningGroupId) : null;
  /** @param {WeekDraft[]} w @param {Record<string, MonthDraft>} m */
  const snapshotOf = (w, m) =>
    JSON.stringify({ w, m: laterMonths.map((x) => m[x.month] ?? BLANK_MONTH) });

  useEffect(() => {
    if (!plan || !draftKey) return;
    const submittedWeeks = draftFrom(plan);
    const submittedMonths = monthsFrom(laterMonths);
    const stored = readCapacityDraft(draftKey, plan.weeks.length);
    if (stored.kind === 'ok') {
      const d = stored.draft;
      const months = { ...submittedMonths };
      for (const m of laterMonths)
        if (d.months[m.month]) months[m.month] = { ...d.months[m.month] };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the form re-opens on the kept draft
      setDraft(/** @type {WeekDraft[]} */ (d.weeks));
      setMonthDraft(months);
      setKept(
        JSON.stringify({
          w: d.weeks,
          m: laterMonths.map((x) => months[x.month] ?? BLANK_MONTH)
        })
      );
      setDraftInfo({
        savedAt: d.savedAt,
        newer: d.partial !== true && d.basedOn !== (plan.latest?.id ?? null)
      });
      setDraftProblem('');
    } else {
      setDraft(submittedWeeks);
      setMonthDraft(submittedMonths);
      setKept(
        JSON.stringify({
          w: submittedWeeks,
          m: laterMonths.map((x) => submittedMonths[x.month] ?? BLANK_MONTH)
        })
      );
      setDraftInfo(null);
      setDraftProblem(stored.kind === 'unreadable' ? 'unreadable' : '');
    }
    // Reset the form when the group, its latest submission or the months change.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the plan's identity, its latest submission and the month read, not the objects
  }, [plan?.planningGroupId, plan?.latest?.id, plansQuery.dataUpdatedAt, laterMonths]);

  if (!identity.supplierId) return <NoSupplierIdentity />;
  if (plansQuery.isPending || drill.kind === 'pending') return <LoadingState breadcrumb={crumb} />;
  // AC-07 / AC-08 — identical refusal for an unknown PO and another supplier's.
  if (drill.kind === 'notFound') return <OrderNotFound persona="supplier" breadcrumb={crumb} />;
  if (plansQuery.isError)
    return (
      <ErrorState
        breadcrumb={crumb}
        error={plansQuery.error}
        onRetry={() => plansQuery.refetch()}
      />
    );
  if (!plan)
    return (
      <EmptyState
        breadcrumb={crumb}
        title={t('inv.capacity.sup.title')}
        subtitle={t('inv.capacity.sup.subtitle')}
        message={t('inv.capacity.empty')}
      />
    );

  const rows = plan.weeks.map((w, i) => {
    const d = draft[i] ?? {
      allocated: '',
      upside: '',
      upsideConfirmed: false,
      reason: '',
      note: ''
    };
    const allocated = readStockNumber(d.allocated);
    const upside = readStockNumber(d.upside);
    const ltp = w.demand;
    const stated =
      allocated.ok && allocated.value !== null
        ? {
            allocated: allocated.value,
            upside: upside.ok && upside.value !== null ? upside.value : undefined
          }
        : null;
    const below = allocated.ok && allocated.value !== null && allocated.value < w.demand;
    return { w, d, allocated, upside, ltp, stated, below, level: ltpCapacityLevel(ltp, stated) };
  });
  const payloadWeeks = rows.map(({ w, d, allocated, upside, level }) => ({
    week: w.week,
    allocated: allocated.ok && allocated.value !== null ? allocated.value : Number.NaN,
    ...(upside.ok && upside.value !== null ? { upside: upside.value } : {}),
    ...(level === 'needsAdditional' && d.upsideConfirmed
      ? { upsideConfirmed: /** @type {const} */ (true) }
      : {}),
    ...(d.reason ? { reason: d.reason } : {}),
    ...(d.note.trim() ? { note: d.note.trim() } : {})
  }));
  const refusal = capacitySubmissionRefusal(
    payloadWeeks,
    (week) => plan.weeks.find((w) => w.week === week)?.demand ?? 0,
    plan.weeks.map((w) => w.week)
  );
  const held = confirm.kind === 'held';

  // The later months: what is typed, the LTP check on it, and what Submit would send.
  const monthRows = laterMonths.map((m) => {
    const d = monthDraft[m.month] ?? BLANK_MONTH;
    const allocated = readStockNumber(d.allocated);
    const upside = readStockNumber(d.upside);
    const stated =
      allocated.ok && allocated.value !== null
        ? {
            allocated: allocated.value,
            upside: upside.ok && upside.value !== null ? upside.value : undefined
          }
        : null;
    return { ...m, d, allocated, upside, stated, level: ltpCapacityLevel(m.demand, stated) };
  });
  /** @type {{ month: string; allocated: number; upside?: number }[]} */
  const monthEntries = [];
  /** @type {{ key: string; month: string } | null} */
  let monthIssue = null;
  for (const m of monthRows) {
    const a = m.d.allocated.trim();
    const u = m.d.upside.trim();
    if (a === '' && u === '') continue;
    if (a === '') {
      monthIssue ??= { key: 'monthNeedsCapacity', month: m.month };
    } else if (
      !m.allocated.ok ||
      m.allocated.value === null ||
      (u !== '' && (!m.upside.ok || m.upside.value === null))
    ) {
      monthIssue ??= { key: 'monthInvalid', month: m.month };
    } else {
      monthEntries.push({
        month: m.month,
        allocated: m.allocated.value,
        ...(u !== '' && m.upside.ok && m.upside.value !== null ? { upside: m.upside.value } : {})
      });
    }
  }
  if (!monthIssue && monthEntries.length > 0) {
    const generic = capacityMonthRefusal(
      monthEntries,
      laterMonths.map((m) => m.month)
    );
    if (generic)
      monthIssue = { key: 'monthInvalid', month: generic.match(/\d{4}-\d{2}/)?.[0] ?? '' };
  }
  const unsaved = snapshotOf(draft, monthDraft) !== kept;

  // INV-D8 — PTI's acceptances on this group, by week (the read is the supplier's own).
  const accepted = new Map(
    (decisionsQuery.data?.items ?? [])
      .filter((d) => d.supplierId === plan.supplierId && d.planningGroupId === plan.planningGroupId)
      .map((d) => [d.week, d])
  );

  /**
   * @param {number} i
   * @param {Partial<WeekDraft>} patch
   */
  const update = (i, patch) =>
    setDraft((prev) => prev.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  /**
   * @param {string} month
   * @param {Partial<MonthDraft>} patch
   */
  const updateMonth = (month, patch) => {
    setMonthDraft((prev) => ({ ...prev, [month]: { ...(prev[month] ?? BLANK_MONTH), ...patch } }));
    setMonthError((e) => (e?.month === month ? null : e));
  };

  // INV-D2 — the first week is the source; the label names it. Allocated only,
  // and the weeks only: a weekly figure is not a monthly total.
  const firstWeek = plan.weeks.length > 0 ? `W${isoWeek(plan.weeks[0].week)}` : '';
  /** @param {string} rowLabel */
  const copyAction = (rowLabel) => {
    if (!held || plan.weeks.length < 2) return null;
    const source = (draft[0]?.allocated ?? '').trim();
    const read = readStockNumber(source);
    const value = read.ok ? read.value : null;
    const copy = () =>
      setDraft((prev) =>
        prev.map((d, j) => (j === 0 || d.allocated === source ? d : { ...d, allocated: source }))
      );
    return (
      <Button
        variant="outline"
        className="!px-2 !py-1 text-xs text-left"
        disabled={value === null}
        onClick={copy}
        data-testid="capacity-copy-allocated"
        aria-label={
          value !== null
            ? t('inv.capacity.copyToAllFor', {
                week: firstWeek,
                row: rowLabel,
                qty: qty(value)
              })
            : t('inv.capacity.copyToAllEmpty', { week: firstWeek, row: rowLabel })
        }
      >
        {t('inv.capacity.copyToAll', { week: firstWeek })}
      </Button>
    );
  };

  // The same for the later months: the first month's figure into the other months
  // of the Allocated row (never the weeks). Shown in both views, since the months
  // are editable in both.
  /** @param {string} rowLabel */
  const copyMonthsAction = (rowLabel) => {
    if (!held || monthRows.length < 2) return undefined;
    const first = monthLabel(monthRows[0].month, i18n.language ?? 'en').split(' ')[0];
    const source = monthRows[0].d.allocated.trim();
    const read = readStockNumber(source);
    const value = read.ok ? read.value : null;
    return (
      <Button
        variant="outline"
        className="!px-2 !py-1 text-xs text-left"
        disabled={value === null}
        onClick={() =>
          setMonthDraft((prev) =>
            Object.fromEntries(
              laterMonths.map((m, j) => [
                m.month,
                j === 0
                  ? (prev[m.month] ?? BLANK_MONTH)
                  : { ...(prev[m.month] ?? BLANK_MONTH), allocated: source }
              ])
            )
          )
        }
        data-testid="capacity-copy-months"
        aria-label={
          value !== null
            ? t('inv.capacity.copyToAllMonthsFor', { month: first, row: rowLabel, qty: qty(value) })
            : t('inv.capacity.copyToAllMonthsEmpty', { month: first, row: rowLabel })
        }
      >
        {t('inv.capacity.copyToAllMonths', { month: first })}
      </Button>
    );
  };

  /**
   * "Clear all" empties every editable cell of the row — the weeks in Weekly,
   * the later months in Monthly — in the form only. Clearing additional capacity clears its confirmations too
   * (CAP-3: a new figure is a new promise).
   * @param {'allocated' | 'upside'} field
   * @param {string} rowLabel
   * @param {'weeks' | 'months'} [scope]
   */
  const clearAction = (field, rowLabel, scope = 'weeks') => {
    if (!held) return null;
    // Offered only when there is something in the row to clear.
    const hasValue =
      scope === 'weeks'
        ? draft.some((d) => d[field].trim() !== '')
        : laterMonths.some((m) => (monthDraft[m.month]?.[field] ?? '').trim() !== '');
    if (!hasValue) return null;
    const clear = () => {
      if (scope === 'weeks')
        setDraft((prev) =>
          prev.map((d) =>
            field === 'allocated'
              ? { ...d, allocated: '' }
              : { ...d, upside: '', upsideConfirmed: false }
          )
        );
      else {
        setMonthDraft((prev) =>
          Object.fromEntries(
            laterMonths.map((m) => [m.month, { ...(prev[m.month] ?? BLANK_MONTH), [field]: '' }])
          )
        );
        setMonthError(null);
      }
    };
    return (
      <Button
        variant="secondary"
        className="!px-2 !py-1 text-xs text-left"
        onClick={clear}
        data-testid={
          scope === 'weeks' ? `capacity-clear-${field}` : `capacity-clear-months-${field}`
        }
        aria-label={t('inv.capacity.clearAllFor', { row: rowLabel })}
      >
        {t('inv.capacity.clearAll')}
      </Button>
    );
  };

  /**
   * @param {'allocated' | 'upside'} field
   * @param {string} rowLabel
   */
  const rowActions = (field, rowLabel) => {
    const copy = field === 'allocated' ? copyAction(rowLabel) : null;
    const clear = clearAction(field, rowLabel);
    return held && (copy || clear) ? (
      <div className="flex flex-wrap gap-1.5">
        {copy}
        {clear}
      </div>
    ) : undefined;
  };

  /**
   * What sits under a row's label in Monthly: the copy (Allocated only) and "Clear all" for the months.
   * @param {'allocated' | 'upside'} field
   * @param {string} rowLabel
   */
  const monthsActions = (field, rowLabel) => {
    const copy = field === 'allocated' ? copyMonthsAction(rowLabel) : null;
    const clear = clearAction(field, rowLabel, 'months');
    return held && monthRows.length > 0 && (copy || clear) ? (
      <div className="flex flex-wrap gap-1.5">
        {copy}
        {clear}
      </div>
    ) : undefined;
  };

  // The months still to confirm: no capacity in force and none typed.
  const monthsToConfirm = monthRows.filter(
    (m) => m.submitted.allocated === '' && m.d.allocated.trim() === ''
  ).length;

  const weeklyVars = /** @type {const} */ ({
    verb: 'submitCapacity',
    supplierId: plan.supplierId,
    planningGroupId: plan.planningGroupId,
    weeks: payloadWeeks
  });

  const submit = async () => {
    setMonthError(null);
    if (monthEntries.length === 0) {
      // No month typed: the weekly Submit, exactly as before, and no monthly call.
      const r = await run(weeklyVars, t('inv.capacity.toast.submitted'));
      if (r.ok && draftKey) {
        clearCapacityDraft(draftKey);
        setDraftInfo(null);
      }
      // The weeks are in; the months are the next step.
      if (r.ok) setWeeksJustSent(true);
      return;
    }
    // The weeks are already in force and untouched (the usual second step: the
    // months, from Monthly view): send the months only, not a duplicate weekly row.
    const weeksUntouched =
      Boolean(plan.latest) && snapshotOf(draft, {}) === snapshotOf(draftFrom(plan), {});
    if (!weeksUntouched) {
      const weekly = await run(weeklyVars);
      if (!weekly.ok) {
        // The weekly call failed: nothing more is sent.
        toast({ variant: 'warning', title: t('inv.toast.refused'), description: weekly.reason });
        return;
      }
    }
    /** @type {string | null} */
    let failed = null;
    try {
      const res = await monthCommand.mutateAsync({
        supplierId: plan.supplierId,
        planningGroupId: plan.planningGroupId,
        months: monthEntries
      });
      if (res.status === 'failed') failed = res.reason ?? t('inv.refusal.generic');
    } catch {
      failed = t('inv.refusal.generic');
    }
    if (failed === null) {
      if (draftKey) clearCapacityDraft(draftKey);
      setDraftInfo(null);
      toast({ variant: 'success', title: t('inv.capacity.toast.submittedMonths') });
      return;
    }
    // Weeks went, the months did not: keep what failed in the draft, say where.
    const month = failed.match(/\d{4}-\d{2}/)?.[0] ?? monthEntries[0].month;
    const text = t('inv.capacity.monthRefused', {
      month: monthLabel(month, i18n.language ?? 'en'),
      reason: failed
    });
    setMonthError({ month, text });
    if (draftKey)
      saveCapacityDraft(draftKey, {
        basedOn: null,
        partial: true,
        weeks: draft,
        months: monthDraft
      });
    toast({ variant: 'warning', title: t('inv.toast.refused'), description: text });
  };

  const saveDraft = () => {
    if (!draftKey) return;
    const rec = saveCapacityDraft(draftKey, {
      basedOn: plan.latest?.id ?? null,
      weeks: draft,
      months: monthDraft
    });
    if (!rec) {
      setDraftProblem('refused');
      return;
    }
    setDraftProblem('');
    setDraftInfo({ savedAt: rec.savedAt, newer: false });
    setKept(snapshotOf(draft, monthDraft));
  };

  const discardDraft = () => {
    if (draftKey) clearCapacityDraft(draftKey);
    const weeks = draftFrom(plan);
    const months = monthsFrom(laterMonths);
    setDraft(weeks);
    setMonthDraft(months);
    setKept(snapshotOf(weeks, months));
    setDraftInfo(null);
    setDraftProblem('');
    setMonthError(null);
  };

  const monthIssueText = monthIssue
    ? t(`inv.capacity.refusal.${monthIssue.key}`, {
        month: monthIssue.month ? monthLabel(monthIssue.month, i18n.language ?? 'en') : ''
      })
    : null;
  /** @param {string} week @param {number} i */
  const monthAt = (week, i) =>
    monthRows[i - rows.length] ?? monthRows.find((m) => m.month === week);

  return (
    <AppShellV2>
      <PageHeader
        breadcrumb={crumb}
        title={t('inv.capacity.sup.title')}
        subtitle={t('inv.capacity.sup.subtitle')}
      />
      <PageMetaLine className="-mt-6 mb-4">
        {t('inv.asOf')} <Data>{formatDate(nowIso)}</Data>
        <SampleDataBadge className="ml-3 align-middle" />
      </PageMetaLine>

      {/* BR-04 / BR-05 — the filter, why these rows, and the way back. */}
      <PoFilterBanner drill={drill} persona="supplier" reason="capacity" />
      {drillWeeks !== null && drillWeeks.length > 0 && (
        // ⚠️ Which line is honest depends on whether the horizon reaches those
        // weeks. "The weeks are marked" beside nothing marked is a claim the
        // screen contradicts, so the out-of-horizon case says THAT instead.
        <p
          className="text-sm text-text-tertiary mb-4"
          data-testid={
            plan.weeks.some((w) => drillWeeks.includes(w.week))
              ? 'capacity-weeks-marked'
              : 'capacity-weeks-outside-horizon'
          }
        >
          {plan.weeks.some((w) => drillWeeks.includes(w.week))
            ? t('oc.drill.weeks.highlighted')
            : t('oc.drill.weeks.outside')}
        </p>
      )}

      <SubTabs
        options={plans.map((p) => ({
          id: p.planningGroupId,
          label: groupLabel(p.planningGroupId)
        }))}
        value={plan.planningGroupId}
        onChange={setGroup}
        className="mb-4"
      />

      <div className="flex flex-wrap items-center gap-3 mb-4" data-testid="capacity-status">
        <CapacityStatusPill status={planStatus(plan)} />
        <span className="text-sm text-text-secondary">
          {plan.latest ? (
            <>
              {t('inv.capacity.lastSubmitted')}{' '}
              <Data>{formatDateTime(plan.latest.submittedAt)}</Data>
            </>
          ) : (
            t('inv.capacity.neverSubmitted')
          )}
        </span>
        <span className="text-sm text-text-secondary">
          {t('inv.capacity.materials')} <Data>{plan.materials.join(', ')}</Data>
        </span>
      </div>

      {gridView === 'weekly' && monthsToConfirm > 0 && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border border-action bg-bg-surface px-3 py-2 mb-3 text-sm text-text-primary"
          data-testid="capacity-months-guide"
          data-just-sent={weeksJustSent ? 'true' : undefined}
        >
          <span>
            {t(weeksJustSent ? 'inv.capacity.guide.next' : 'inv.capacity.guide.todo', {
              count: monthsToConfirm
            })}
          </span>
          <Button
            variant="outline"
            className="!px-3 !py-1 text-sm"
            onClick={() => setGridView('monthly')}
            data-testid="capacity-months-guide-open"
          >
            {t('inv.capacity.guide.open')}
          </Button>
        </div>
      )}
      {draftInfo && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border border-border-subtle bg-bg-hover px-3 py-2 mb-3 text-sm text-text-primary"
          data-testid="capacity-draft-banner"
        >
          <span>{t('inv.capacity.draft.saved', { when: formatDateTime(draftInfo.savedAt) })}</span>
          {draftInfo.newer && (
            <span className="text-warning-hover" data-testid="capacity-draft-newer">
              {t('inv.capacity.draft.newer')}
            </span>
          )}
          <Button
            variant="secondary"
            className="!px-2 !py-1 text-xs"
            onClick={discardDraft}
            data-testid="capacity-draft-discard"
          >
            {t('inv.capacity.draft.discard')}
          </Button>
        </div>
      )}
      {draftProblem === 'unreadable' && (
        <p
          className="text-sm text-warning-hover mb-3"
          role="status"
          data-testid="capacity-draft-unreadable"
        >
          {t('inv.capacity.draft.unreadable')}
        </p>
      )}
      {/* REQ-E08-04 BR-05 (BL-62) — the field is explained where it is entered. */}
      <p className="text-xs text-text-tertiary mb-2" data-testid="capacity-upside-help">
        {t('inv.capacity.upsideHelp')}
      </p>
      <p className="text-xs text-text-tertiary mb-2" data-testid="capacity-ltp-help">
        {t('inv.capacity.ltpHelp')}
      </p>
      {/* CAP-1 wave 1 (Table C) — metrics per row, weeks per column. Inputs sit
          row by row in the DOM, so Tab runs along a row (C-05). */}
      <div className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm mb-4">
        <WeekGrid
          label={groupLabel(plan.planningGroupId)}
          corner={t('inv.capacity.col.week')}
          currentWeek={nowIso.slice(0, 10)}
          testId="capacity-grid"
          viewKey={VIEW_KEY}
          editable={held}
          compactHeaders
          weeks={[
            ...rows.map(({ w, below }) => ({
              week: w.week,
              gap: below,
              drill: drillWeeks?.includes(w.week) ?? false,
              testId: `capacity-week-${w.week}`,
              headerAttrs: { 'data-drill-week': drillWeeks?.includes(w.week) ? 'true' : undefined },
              marker: w.needsReEntry ? (
                <ReEntryPill testId={`capacity-reentry-${w.week}`} />
              ) : undefined
            })),
            ...monthRows.map((m) => ({
              week: m.month,
              trailing: true,
              range: m.range,
              testId: `capacity-month-col-${m.month}`
            }))
          ]}
          rows={[
            {
              id: 'ltp',
              label: <TermLabel term="capacityLtp" />,
              unit: plan.uom,
              combine: 'sum',
              value: (_w, i) => rows[i].ltp,
              format: qty,
              cell: (week, i) => {
                const m = i >= rows.length ? monthAt(week, i) : null;
                return m ? (
                  <Data data-testid={`capacity-ltp-qty-${m.month}`}>{qty(m.demand)}</Data>
                ) : (
                  <Data data-testid={`capacity-ltp-qty-${week}`}>{qty(rows[i].ltp)}</Data>
                );
              }
            },
            {
              id: 'allocated',
              label: <TermLabel term="allocatedCapacity" />,
              unit: plan.uom,
              action: rowActions('allocated', t('inv.capacity.row.allocated')),
              monthsAction: monthsActions('allocated', t('inv.capacity.row.allocated')),
              // CAP-2 — the month sums what is typed, as the BE and pill do.
              combine: 'sum',
              value: (_w, i) => rows[i].stated?.allocated ?? null,
              format: qty,
              cell: (week, i) => {
                const m = i >= rows.length ? monthAt(week, i) : null;
                if (m)
                  return (
                    <GroupedNumberInput
                      id={`capacity-allocated-input-${m.month}`}
                      aria-label={t('inv.capacity.allocatedForMonth', {
                        month: monthLabel(m.month, i18n.language ?? 'en')
                      })}
                      className={gridInputClass}
                      disabled={!held}
                      value={m.d.allocated}
                      onChange={(v) => updateMonth(m.month, { allocated: v })}
                    />
                  );
                const carriedFrom = rows[i].w.entry?.carriedFrom ?? null;
                return (
                  <div className="space-y-1">
                    <GroupedNumberInput
                      id={`capacity-allocated-input-${week}`}
                      aria-label={t('inv.capacity.allocatedFor', { week: formatDate(week) })}
                      className={gridInputClass}
                      disabled={!held}
                      value={rows[i].d.allocated}
                      onChange={(v) => update(i, { allocated: v })}
                    />
                    {carriedFrom ? (
                      <span
                        className="block text-xs text-text-tertiary"
                        data-testid={`capacity-carried-${week}`}
                      >
                        <Trans
                          i18nKey="inv.capacity.carriedFrom"
                          values={{ week: formatDate(carriedFrom) }}
                          components={{ d: <Data>{null}</Data> }}
                        />
                      </span>
                    ) : null}
                  </div>
                );
              }
            },
            {
              id: 'upside',
              label: <TermLabel term="additionalCapacity" />,
              unit: plan.uom,
              action: rowActions('upside', t('inv.capacity.row.upside')),
              monthsAction: monthsActions('upside', t('inv.capacity.row.upside')),
              combine: 'sum',
              value: (_w, i) => rows[i].stated?.upside ?? null,
              format: qty,
              cell: (week, i) => {
                const m = i >= rows.length ? monthAt(week, i) : null;
                if (m)
                  return (
                    <GroupedNumberInput
                      aria-label={t('inv.capacity.upsideForMonth', {
                        month: monthLabel(m.month, i18n.language ?? 'en')
                      })}
                      className={gridInputClass}
                      disabled={!held}
                      value={m.d.upside}
                      onChange={(v) => updateMonth(m.month, { upside: v })}
                    />
                  );
                return (
                  <div className="space-y-1">
                    <GroupedNumberInput
                      aria-label={t('inv.capacity.upsideFor', { week: formatDate(week) })}
                      className={gridInputClass}
                      disabled={!held}
                      value={rows[i].d.upside}
                      onChange={(v) => update(i, { upside: v, upsideConfirmed: false })}
                    />
                    {rows[i].level === 'needsAdditional' && (
                      <label className="flex items-start gap-1 text-xs text-text-secondary">
                        <input
                          type="checkbox"
                          className="mt-0.5 accent-action"
                          aria-label={t('inv.capacity.confirmUpsideFor', {
                            week: formatDate(week)
                          })}
                          data-testid={`capacity-confirm-upside-${week}`}
                          disabled={!held}
                          checked={rows[i].d.upsideConfirmed}
                          onChange={(e) => update(i, { upsideConfirmed: e.target.checked })}
                        />
                        <span aria-hidden="true">{t('inv.capacity.confirmUpside')}</span>
                      </label>
                    )}
                  </div>
                );
              }
            },
            {
              id: 'be',
              label: <TermLabel term="capacityBe" />,
              unit: plan.uom,
              combine: 'sum',
              value: (_w, i) => {
                const st = rows[i].stated;
                return st ? st.allocated + (st.upside ?? 0) : null;
              },
              format: qty,
              cell: (week, i) => {
                const m = i >= rows.length ? monthAt(week, i) : null;
                const stated = m ? m.stated : rows[i].stated;
                return (
                  <span data-testid={`capacity-be-${m ? m.month : week}`}>
                    {stated ? (
                      <Data>{qty(stated.allocated + (stated.upside ?? 0))}</Data>
                    ) : (
                      <span className="text-text-tertiary">—</span>
                    )}
                  </span>
                );
              }
            },
            {
              id: 'ltpCheck',
              label: <TermLabel term="ltpAgainstCapacity" />,
              align: 'start',
              // CAP-2 BR-03 — the month shows its worst week, with the count.
              combine: 'status',
              value: (_w, i) => rows[i].level,
              severity: ltpSeverity,
              monthCell: (level, m) => (
                <LtpCheckPill level={level} testId={`capacity-ltp-month-${m.key}`} />
              ),
              cell: (week, i) => {
                const m = i >= rows.length ? monthAt(week, i) : null;
                return m ? (
                  <LtpCheckPill level={m.level} testId={`capacity-ltp-later-${m.month}`} />
                ) : (
                  <LtpCheckPill
                    level={rows[i].level}
                    confirmed={rows[i].d.upsideConfirmed}
                    testId={`capacity-ltp-${week}`}
                  />
                );
              }
            },
            {
              // C-02 — the row is always present, so the grid never jumps.
              id: 'reason',
              label: t('inv.capacity.col.reason'),
              align: 'start',
              // CAP-2 BR-03 / BR-05 — every distinct reason of the month's weeks,
              // as text: the select stays in the weekly view.
              combine: 'distinct',
              value: (_w, i) => {
                const { d, below } = rows[i];
                if (!below || !d.reason) return null;
                const name = reasonLabel('capacityShortfall', d.reason);
                return d.note.trim() ? `${name} — ${d.note.trim()}` : name;
              },
              cell: (week, i) => {
                // A later month states no reason: a dash, or why its save was refused.
                if (i >= rows.length) {
                  const m = monthAt(week, i);
                  return monthError && m && monthError.month === m.month ? (
                    <span
                      className="text-xs text-warning-hover break-words"
                      data-testid={`capacity-month-error-${m.month}`}
                    >
                      {monthError.text}
                    </span>
                  ) : (
                    <span className="text-xs text-text-tertiary">—</span>
                  );
                }
                const { d, below } = rows[i];
                return below ? (
                  <div className={REASON_CELL}>
                    <select
                      id={`capacity-reason-input-${week}`}
                      aria-label={t('inv.capacity.reasonFor', { week: formatDate(week) })}
                      title={
                        d.reason
                          ? reasonLabel('capacityShortfall', d.reason)
                          : t('inv.capacity.reason.select')
                      }
                      className={compactFieldClass}
                      disabled={!held}
                      value={d.reason}
                      onChange={(e) =>
                        update(i, {
                          reason: /** @type {CapacityReason | ''} */ (e.target.value)
                        })
                      }
                    >
                      <option value="">{t('inv.capacity.reason.select')}</option>
                      {capacityReasons.map((r) => (
                        <option key={r} value={r}>
                          {reasonLabel('capacityShortfall', r)}
                        </option>
                      ))}
                    </select>
                    {shortfallReasonNeedsNote(d.reason) && (
                      <input
                        id={`capacity-note-input-${week}`}
                        aria-label={t('inv.capacity.noteFor', { week: formatDate(week) })}
                        className={compactFieldClass}
                        placeholder={t('inv.capacity.notePlaceholder')}
                        disabled={!held}
                        value={d.note}
                        onChange={(e) => update(i, { note: e.target.value })}
                      />
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-text-tertiary">—</span>
                );
              }
            },
            {
              // INV-D8 — PTI's decision, read only; the row shows once PTI has one.
              id: 'ptiDecision',
              label: <TermLabel term="ptiCapacityDecision" />,
              align: 'start',
              hidden: accepted.size === 0,
              cell: (week) => {
                const d = accepted.get(week);
                return d ? (
                  <span
                    className="text-xs text-text-secondary"
                    data-testid={`capacity-pti-accepted-${week}`}
                  >
                    {t('capDecision.supplier.accepted')} <Data>{formatDate(d.decidedAt)}</Data>
                  </span>
                ) : (
                  <span className="text-xs text-text-tertiary">—</span>
                );
              }
            }
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {!refusal && monthIssueText && (
          <p
            role="status"
            className="text-sm text-warning-hover"
            data-testid="capacity-month-refusal"
          >
            {monthIssueText}
            {gridView === 'weekly' && (
              <Button
                variant="outline"
                className="ml-2 !px-2 !py-1 text-xs"
                onClick={() => setGridView('monthly')}
                data-testid="capacity-month-refusal-open"
              >
                {t('inv.capacity.guide.open')}
              </Button>
            )}
          </p>
        )}
        {draftProblem === 'refused' && (
          <p
            role="status"
            className="text-sm text-warning-hover"
            data-testid="capacity-draft-refused"
          >
            {t('inv.capacity.draft.refused')}
          </p>
        )}
        {refusal && (
          <p role="status" className="text-sm text-warning-hover" data-testid="capacity-refusal">
            <RefusalLine
              refusalKey={`inv.capacity.refusal.${refusal.refusal}`}
              week={refusal.week}
              target={
                gridView === 'weekly' &&
                refusal.week &&
                plan.weeks.some((w) => w.week === refusal.week)
                  ? REFUSAL_TARGET[refusal.refusal]
                  : undefined
              }
            />
          </p>
        )}
        {held ? (
          <>
            <Button
              variant="secondary"
              disabled={!unsaved}
              onClick={saveDraft}
              data-testid="capacity-save-draft"
            >
              {t('inv.capacity.saveDraft')}
            </Button>
            <Button
              variant="outline"
              disabled={
                pending || monthCommand.isPending || refusal !== null || monthIssue !== null
              }
              onClick={() => void submit()}
              data-testid="capacity-submit"
            >
              {t('inv.capacity.submit')}
            </Button>
          </>
        ) : (
          <HandoffNotice availability={confirm} testId="handoff-capacity-confirm" />
        )}
      </div>
      {held && (
        <p
          className="mt-2 text-right text-xs text-text-tertiary"
          data-testid="capacity-submit-hint"
        >
          {t('inv.capacity.submitHint')}
        </p>
      )}
    </AppShellV2>
  );
};

export default SupplierCapacity;
