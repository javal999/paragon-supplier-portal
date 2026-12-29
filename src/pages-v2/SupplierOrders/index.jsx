/** @import React from 'react' */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { OrderNotFound, PoFilterBanner, usePoDrillFilter } from '../orders/PoDrillFilter';
import OrdersViewSwitch, { useOrdersView } from '../orders/OrdersViewSwitch';
import SupplierOrderSummary from '../SupplierOrderSummary';
import { AlertCircle } from 'lucide-react';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import SapDataAgeBanner from '@components/ui-v2/SapDataAgeBanner';
import PageMetaLine from '@components/ui-v2/PageMetaLine';
import ProvenanceMarker from '@components/ui-v2/ProvenanceMarker';
import SubTabs from '@components/ui-v2/SubTabs';
import SidePanel from '@components/ui-v2/SidePanel';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import { useTranslation } from 'react-i18next';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { useVerbAvailability, useNextAct } from '@hooks/useVerbAvailability';
import { waitingLineVerbs } from '@services/transitions/callOffRules';
import { useUrlEnumParam } from '@hooks/useUrlEnumParam';
import { POStatus } from '@services/data/types';
import { formatNumber } from '@lib/format';
import NoSupplierIdentity from '@components/ui-v2/NoSupplierIdentity';
import LoadingState from '@components/ui-v2/LoadingState';
import ErrorState from '@components/ui-v2/ErrorState';
import EmptyState from '@components/ui-v2/EmptyState';
import {
  useASNs,
  useCallOffs,
  useCurrentSupplier,
  useGoodsReceipts,
  usePurchaseOrders
} from '@services/query/hooks';
/** @import { PoRejectionCause, PurchaseOrder } from '@services/data/types' */
import { ordersNow } from '../orders/PoCollaboration';
import { useActiveReasonCodes, useReasonLabel } from '../admin/reasonCodeDisplay';
import { seedConfirmQty } from '../orders/poConfirmModel';
import { createAsnHref, useAsnWizardAvailability } from '../shipments/asnWizardEntry';
import { goToCallOffsHref, poOrderAction, viewAsnHref } from '../orders/poRouteControls';
import SingleDeliveryFacts from '../orders/SingleDeliveryFacts';
/** @import { AdjustDraft, PanelMode, RejectDraft, TabKey } from './const' */
import { ACTION_STATUSES, COMPLETED_STATUSES, PROGRESS_STATUSES } from './const';
import { filterByTab, fmtDate, readPanelDrafts } from './utils';
import { usePoCommands } from './hooks/usePoCommands';
import MaterialSearch, {
  bestLineMatch,
  documentNumberMatches,
  useMaterialMatcher
} from '@components/ui-v2/MaterialSearch';
/** @import { LineMatch } from '@components/ui-v2/MaterialSearch' */
import BulkReviewDialog from '../orders/BulkReviewDialog';
import { asRequestedConfirm, poBulkEligible, poNeedsDecision } from './bulkConfirm';
import OrdersKpis from './components/OrdersKpis';
import OrdersTable from './components/OrdersTable';
import PanelFooter from './components/PanelFooter';
import KeyFacts from './components/KeyFacts';
import LineItemsSection from './components/LineItemsSection';
import DeliveryNotesSection from './components/DeliveryNotesSection';
import AdjustForm from './components/AdjustForm';
import RejectForm from './components/RejectForm';
import DetailSections from './components/DetailSections';
import ConfirmedSummary from './components/ConfirmedSummary';

/**
 * The List view of Purchase orders: the PO worklist and its panel.
 * Owns the tab, the seat's verb answers, the queries and the panel state
 * (selection, mode and the answer drafts), which must survive the loading /
 * empty early returns; the drafts are read by `readPanelDrafts` and the
 * commands come from `usePoCommands`. Split into a page folder by Phase 5 (no
 * behaviour change).
 * @type {React.FC}
 */
const SupplierOrdersList = () => {
  const { t } = useTranslation();
  // BL-32 — the administrator's lists in force: only active codes are offered.
  const adjustReasons = useActiveReasonCodes('poAdjust');
  const rejectCauseCodes = useActiveReasonCodes('poReject');
  const reasonLabel = useReasonLabel();
  const ORDERS_CRUMB = [t('supplierOrders.crumb.transact'), t('supplierOrders.crumb.myOrders')];
  const { identity } = useCurrentIdentity();
  const { supplierId } = identity;
  const confirmAvailability = useVerbAvailability('po:confirm');
  // ⚠️ **ASKED SEPARATELY FROM `po:confirm`, AND §76 REQUIRES IT RATHER THAN
  // MERELY PERMITTING IT.** The two verbs are CO-REACHABLE on the same document:
  // `t_po_acknowledge` is legal from `Sent | Viewed` and `t_po_confirm` from
  // `Sent | Viewed | Acknowledged`, so a `Sent` PO offers both at once, in two
  // slots, in the same footer. One collapsed notice would name an owner for an
  // act the reader was not looking at — which is exactly the case §76 retired
  // the group notice for. Both atoms sit in `fulfilment` today, so the two
  // answers agree on every seat that exists; they are asked apart so the answer
  // stays right if the lanes ever split.
  const acknowledgeAvailability = useVerbAvailability('po:acknowledge');
  // The other two answers and the shipping notice — each asked of its own atom.
  const adjustAvailability = useVerbAvailability('po:adjust');
  const rejectAvailability = useVerbAvailability('po:reject');
  const shippingAvailability = useVerbAvailability('po:shipping-notice');
  // IA-S01 — "Create ASN" opens the Create-ASN wizard started for this PO, so
  // it asks the wizard's own pair of atoms (create and submit).
  const asnWizard = useAsnWizardAvailability();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(/** @type {TabKey} */ ('all'));
  // BL-473 — one search box finds a PO number or an item of its lines
  // (material code, material name, or the supplier's own trade name).
  const [search, setSearch] = useState('');
  // Deep-link read: `?tab=action` lands "purchase orders to respond to" on
  // the Action tab.
  useUrlEnumParam(
    'tab',
    /** @type {TabKey[]} */ (['all', 'action', 'progress', 'completed']),
    setActiveTab
  );
  const [selected, setSelected] = useState(/** @type {PurchaseOrder | null} */ (null));
  const [panelMode, setPanelMode] = useState(/** @type {PanelMode} */ ('detail'));
  // ⚠️ **THE MODE IS DERIVED, NOT READ, AND THAT IS WHAT MAKES THE GUARD COVER
  // EVERY ENTRANCE INSTEAD OF ONE.** `po:confirm` is FULFILMENT's. The commit
  // lives in `panelMode === 'editing'`, and that mode is component STATE reached
  // THREE ways, only one of which passed the notice below:
  //   · `startEditing` — behind the `detail`-footer notice (the guarded door);
  //   · `openOrderPanel(po, 'editing')` from the table's row action — the
  //     PRIMARY path, and it walked straight past it;
  //   · the adjust / reject footers' back-button, re-entering from inside.
  // A seat can also be NARROWED while the panel already stands open, which is
  // reachable rather than a dead branch — `SupplierShipments` states the same
  // reason for gating its wizard TAB rather than the button that opens it.
  //
  // Collapsing 'editing' to 'detail' when the verb is not held answers all four
  // in ONE statement, and it keeps §76's one-notice-per-verb intact: an unheld
  // seat lands on the notice that is ALREADY THERE rather than meeting a second
  // one. `adjusting` and `rejecting` (REQ-E07-02) get the same arm on their own
  // atoms (`po:adjust`, `po:reject`); `confirmed` is only reachable after a
  // successful dispatch, which requires the verb held.
  /** @type {PanelMode} */
  const effectivePanelMode =
    (panelMode === 'editing' && confirmAvailability.kind !== 'held') ||
    (panelMode === 'adjusting' && adjustAvailability.kind !== 'held') ||
    (panelMode === 'rejecting' && rejectAvailability.kind !== 'held')
      ? 'detail'
      : panelMode;
  // CP-0 · W1 · 2f-c — RAW-BACKED (string[]), the 2f-a state-shape lesson:
  // `number[]` had no representation for a cleared cell, so `Number('')`
  // fabricated a 0 into state and left the policy to bounce it after the fact.
  const [confirmedQtyRaws, setConfirmedQtyRaws] = useState(/** @type {string[]} */ ([]));
  const [deliveryDate, setDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmedAt, setConfirmedAt] = useState(/** @type {string} */ (''));
  const [adjustDrafts, setAdjustDrafts] = useState(/** @type {Record<string, AdjustDraft>} */ ({}));
  const [rejectDrafts, setRejectDrafts] = useState(/** @type {Record<string, RejectDraft>} */ ({}));
  const [rejectCauses, setRejectCauses] = useState(/** @type {PoRejectionCause[]} */ ([]));
  const [responseComment, setResponseComment] = useState('');
  const [completionDate, setCompletionDate] = useState('');

  // The reads of the drafts, and the commands that dispatch them. Pure reads,
  // above the early returns because the commands hook needs them.
  const {
    lineReads,
    lineBounds,
    allQtysOk,
    confirmQuantities,
    rejectedLines,
    rejectAll,
    adjustLines,
    adjustReady,
    totalConfirmedQty,
    hasQtyChange,
    hasDateChange
  } = readPanelDrafts(selected, confirmedQtyRaws, adjustDrafts, deliveryDate, rejectDrafts);
  const {
    confirmMutation,
    acknowledgeMutation,
    adjustMutation,
    rejectMutation,
    shippingMutation,
    confirmOrder,
    submitAdjust,
    submitReject,
    saveCompletionDate,
    acknowledgeOrder
  } = usePoCommands({
    selected,
    confirmQuantities,
    allQtysOk,
    rejectedLines,
    deliveryDate,
    notes,
    setConfirmedAt,
    setPanelMode,
    adjustLines,
    adjustReady,
    responseComment,
    rejectCauses,
    completionDate
  });

  const supplierQuery = useCurrentSupplier();
  const posQuery = usePurchaseOrders();
  const asnsQuery = useASNs();
  const callOffsQuery = useCallOffs();
  const receiptsQuery = useGoodsReceipts();
  const matchOf = useMaterialMatcher();
  const nowIso = ordersNow();

  const mySupplier = supplierQuery.data ?? null;

  const MY_POS = useMemo(
    () => [...(posQuery.data?.items ?? [])].sort((a, b) => b.orderDate.localeCompare(a.orderDate)),
    [posQuery.data]
  );

  const counts = useMemo(
    () => ({
      all: MY_POS.length,
      action: MY_POS.filter((p) => ACTION_STATUSES.includes(p.status)).length,
      progress: MY_POS.filter((p) => PROGRESS_STATUSES.includes(p.status)).length,
      // TL-D28 (owner, 2026-11-02): the In Progress tile counts POs in delivery and
      // not yet fully delivered; the In progress tab still lists Confirmed too.
      inDelivery: MY_POS.filter((p) => p.status === POStatus.PARTIALLY_DELIVERED).length,
      completed: MY_POS.filter((p) => COMPLETED_STATUSES.includes(p.status)).length
    }),
    [MY_POS]
  );

  const totalValuePending = useMemo(
    () =>
      MY_POS.filter((p) => !COMPLETED_STATUSES.includes(p.status)).reduce(
        (s, p) => s + p.totalValue,
        0
      ),
    [MY_POS]
  );

  const tabPOs = useMemo(() => filterByTab(activeTab, MY_POS), [activeTab, MY_POS]);

  // UCX-P2 v2 (BL-363) — the bulk "confirm as requested" selection. Nothing
  // starts ticked; only records a bulk confirm may take are tickable.
  const [bulkTicked, setBulkTicked] = useState(/** @type {Set<string>} */ (new Set()));
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState(
    /** @type {import('../orders/BulkReviewDialog').BulkReviewResult | null} */ (null)
  );

  /**
   * BL-473 — the POs of a tab that a query finds, with the line match when an
   * item is what found them. A PO number match is visible in the row itself;
   * an empty query keeps every PO of the tab.
   * @param {string} query
   * @param {readonly PurchaseOrder[]} pos
   * @returns {Array<{ po: PurchaseOrder; match: LineMatch | null }>}
   */
  const searchTabPOs = (query, pos) => {
    const q = query.trim();
    if (q === '') return pos.map((po) => ({ po, match: null }));
    /** @type {Array<{ po: PurchaseOrder; match: LineMatch | null }>} */
    const hits = [];
    for (const po of pos) {
      if (documentNumberMatches(q, [po.poNumber])) {
        hits.push({ po, match: null });
        continue;
      }
      const hit = bestLineMatch(
        q,
        po.lineItems.map((li) => ({ code: li.materialCode, description: li.description })),
        po.supplierId,
        matchOf
      );
      if (hit !== null) hits.push({ po, match: hit });
    }
    return hits;
  };
  const searchHits = searchTabPOs(search, tabPOs);
  const displayPOs = searchHits.map((h) => h.po);
  /** @type {Map<string, LineMatch>} */
  const itemMatchByPoId = new Map();
  for (const hit of searchHits) if (hit.match !== null) itemMatchByPoId.set(hit.po.id, hit.match);

  /** @param {PurchaseOrder} po */
  const eligiblePo = (po) => poBulkEligible(po, nowIso);
  const tickedPOs = displayPOs.filter((po) => bulkTicked.has(po.id) && eligiblePo(po));
  const eligiblePOs = displayPOs.filter(eligiblePo);
  const allTicked = eligiblePOs.length > 0 && eligiblePOs.every((po) => bulkTicked.has(po.id));
  /** @param {PurchaseOrder} po */
  const toggleBulk = (po) => {
    if (!eligiblePo(po)) return;
    setBulkTicked((prev) => {
      const next = new Set(prev);
      if (next.has(po.id)) next.delete(po.id);
      else next.add(po.id);
      return next;
    });
  };
  const toggleAll = () =>
    setBulkTicked(allTicked ? new Set() : new Set(eligiblePOs.map((po) => po.id)));
  // BL-473 AC-5 — a ticked order that the search hides is no longer ticked:
  // nothing the supplier cannot see is confirmed by the bulk action.
  /** @param {string} next */
  const changeSearch = (next) => {
    setSearch(next);
    const visible = new Set(searchTabPOs(next, tabPOs).map((h) => h.po.id));
    const inTab = new Set(tabPOs.map((po) => po.id));
    setBulkTicked((prev) =>
      [...prev].some((id) => inTab.has(id) && !visible.has(id))
        ? new Set([...prev].filter((id) => !inTab.has(id) || visible.has(id)))
        : prev
    );
  };
  /** Why a row cannot be ticked, for its checkbox title ('' when it can). */
  /** @param {PurchaseOrder} po */
  const bulkReasonOf = (po) => {
    const why = poNeedsDecision(po, nowIso);
    return why ? t(`supplierOrders.bulk.reason.${why}`) : '';
  };
  const runBulkConfirm = async () => {
    setBulkBusy(true);
    const done = [];
    const refused = [];
    for (const po of tickedPOs) {
      const result = await confirmMutation.mutateAsync(asRequestedConfirm(po));
      if (result.status === 'failed')
        refused.push({ title: po.poNumber, reason: String(result.reason ?? '') });
      else done.push(po.poNumber);
    }
    setBulkBusy(false);
    setBulkResult({ done, refused });
    setBulkTicked((prev) => {
      const next = new Set(prev);
      for (const po of tickedPOs) next.delete(po.id);
      return next;
    });
  };

  const maxOrderDate = useMemo(
    () => MY_POS.reduce((a, p) => (p.orderDate > a ? p.orderDate : a), MY_POS[0]?.orderDate ?? ''),
    [MY_POS]
  );

  // WHO ACTS NEXT — read from the LIVE row for the same reason Key Facts is: a
  // line derived from the open-time snapshot would keep naming yesterday's
  // waiter after a confirm lands.
  //
  // ⚠️ **ABOVE EVERY EARLY RETURN, AND THAT PLACEMENT IS THE WHOLE OF IT.** This
  // component returns early five times (no identity, pending, error, no
  // supplier, empty), so a hook below them runs on some renders and not others —
  // "Rendered more hooks than during the previous render", which is how this was
  // caught. `selectedLive` is computed after those returns and cannot move; the
  // STATE STRING is all the hook needs, so it is derived here instead.
  const nextActPO = selected ? (MY_POS.find((p) => p.id === selected.id) ?? selected) : undefined;
  const nextAct = useNextAct('purchaseOrder', nextActPO?.status, waitingLineVerbs(nextActPO));

  // A link from the order summary opens that PO (`?po=<id>`). Above the early
  // returns for the same reason as the hook above.
  const linkedPoId = searchParams.get('po');
  // REQ-E07-03 — the drill-through filter. A supplier addressing another
  // supplier's PO lands in `notFound`: the PO read never returned it (BR-06).
  const drill = usePoDrillFilter();
  // IA F-3 — the panel follows the address: a new `?po=` opens that PO even
  // while another is open. Only a CHANGE of the parameter acts, so a refetch
  // never pulls the panel back from a PO the supplier picked in the table.
  const appliedPoId = useRef(/** @type {string | null} */ (null));
  useEffect(() => {
    if (!linkedPoId) {
      appliedPoId.current = null;
      return;
    }
    if (appliedPoId.current === linkedPoId) return;
    const po = MY_POS.find((p) => p.id === linkedPoId);
    if (po) {
      appliedPoId.current = linkedPoId;
      openOrderPanel(po, 'detail');
    }
  }, [linkedPoId, MY_POS]);

  if (!supplierId) return <NoSupplierIdentity />;
  if (
    supplierQuery.isPending ||
    posQuery.isPending ||
    asnsQuery.isPending ||
    callOffsQuery.isPending ||
    receiptsQuery.isPending
  )
    return <LoadingState breadcrumb={ORDERS_CRUMB} />;
  if (
    supplierQuery.isError ||
    posQuery.isError ||
    asnsQuery.isError ||
    callOffsQuery.isError ||
    receiptsQuery.isError
  )
    return (
      <ErrorState
        breadcrumb={ORDERS_CRUMB}
        error={
          supplierQuery.error ??
          posQuery.error ??
          asnsQuery.error ??
          callOffsQuery.error ??
          receiptsQuery.error
        }
        onRetry={() => {
          supplierQuery.refetch();
          posQuery.refetch();
          asnsQuery.refetch();
          callOffsQuery.refetch();
          receiptsQuery.refetch();
        }}
      />
    );
  if (!mySupplier) return <NoSupplierIdentity />;
  // AC-07 / AC-08 — not found, identically, for an unknown PO and for one that
  // belongs to another supplier.
  if (drill.kind === 'pending') return <LoadingState breadcrumb={ORDERS_CRUMB} />;
  if (drill.kind === 'notFound')
    return <OrderNotFound persona="supplier" breadcrumb={ORDERS_CRUMB} />;
  if (MY_POS.length === 0)
    return (
      <EmptyState
        breadcrumb={ORDERS_CRUMB}
        title={t('supplierOrders.empty.title')}
        subtitle={t('supplierOrders.empty.subtitle', { supplier: mySupplier.name })}
        message={t('supplierOrders.empty.message')}
      />
    );

  // Riding fix: the drawer reads a LIVE PO from the invalidated query (not the
  // frozen open-time snapshot), so Key Facts reflects a post-command status —
  // same class as the KPI staleness. Falls back to the snapshot if the row left
  // the current view.
  const selectedLive = selected ? (MY_POS.find((p) => p.id === selected.id) ?? selected) : null;
  const callOffs = callOffsQuery.data?.items ?? [];
  const asns = asnsQuery.data?.items ?? [];
  const receipts = receiptsQuery.data?.items ?? [];
  /** @param {PurchaseOrder} po */
  const routeActionOf = (po) => poOrderAction(po, { callOffs, asns, receipts });
  const selectedPo = selectedLive ?? selected;
  const selectedRouteAction = selectedPo ? routeActionOf(selectedPo) : 'view';

  // A hoisted declaration, so the `?po=` effect above the early returns can call it.
  /**
   * @param {PurchaseOrder} po
   * @param {PanelMode} [mode]
   */
  function openOrderPanel(po, mode = 'detail') {
    setSelected(po);
    // Seeded CANONICAL (ungrouped) — these orders run to 150,000+ units, so a
    // display-formatter seed would open every line refusing its own default.
    setConfirmedQtyRaws(po.lineItems.map((li) => seedConfirmQty(li.quantity)));
    setDeliveryDate(po.requestedDeliveryDate);
    setNotes('');
    setConfirmedAt('');
    setAdjustDrafts(
      Object.fromEntries(
        po.lineItems.map((li) => [
          li.id,
          {
            on: false,
            reasonCode: '',
            note: '',
            qty: seedConfirmQty(li.quantity),
            date: po.requestedDeliveryDate
          }
        ])
      )
    );
    setRejectDrafts(
      Object.fromEntries(po.lineItems.map((li) => [li.id, { on: false, reasonCode: '', note: '' }]))
    );
    setRejectCauses([]);
    setResponseComment('');
    setCompletionDate(po.shippingNotice?.expectedCompletionDate ?? '');
    setPanelMode(mode);
  }

  const closePanel = () => {
    setSelected(null);
    setPanelMode('detail');
  };

  const startEditing = () => setPanelMode('editing');

  /**
   * @param {string} lineId
   * @param {Partial<AdjustDraft>} patch
   */
  const updateDraft = (lineId, patch) => {
    setAdjustDrafts((prev) => ({ ...prev, [lineId]: { ...prev[lineId], ...patch } }));
    // BL-478 — a line answers one way: adjusting it clears Cannot supply.
    if (patch.on === true) {
      setRejectDrafts((prev) =>
        prev[lineId] ? { ...prev, [lineId]: { ...prev[lineId], on: false } } : prev
      );
    }
  };

  /**
   * @param {string} lineId
   * @param {Partial<RejectDraft>} patch
   */
  const updateRejectDraft = (lineId, patch) => {
    setRejectDrafts((prev) => ({ ...prev, [lineId]: { ...prev[lineId], ...patch } }));
    // A line answers one way: Cannot supply clears its counter-offer draft.
    if (patch.on === true) {
      setAdjustDrafts((prev) =>
        prev[lineId] ? { ...prev, [lineId]: { ...prev[lineId], on: false } } : prev
      );
    }
  };

  /**
   * IA-S01 — open the Create-ASN wizard on Shipments & ASN, started for this
   * PO, with the way back to it.
   * @param {PurchaseOrder} po
   */
  const openAsnWizard = (po) => navigate(createAsnHref({ poId: po.id, fromPo: true }));

  const goToASN = () => {
    if (!selected) return;
    openAsnWizard(selected);
  };

  /**
   * @param {PurchaseOrder} po
   * @param {React.MouseEvent} e
   */
  const handleRowAction = (po, e) => {
    e.stopPropagation();
    if (ACTION_STATUSES.includes(po.status)) {
      openOrderPanel(po, 'editing');
      return;
    }
    const action = routeActionOf(po);
    if (action === 'callOffs') {
      navigate(goToCallOffsHref(po));
      return;
    }
    if (action === 'viewAsn') {
      navigate(viewAsnHref(po));
      return;
    }
    if (action === 'createAsn' && asnWizard.held) {
      openAsnWizard(po);
      return;
    }
    openOrderPanel(po, 'detail');
  };
  const goToCallOffs = () => {
    if (selectedPo) navigate(goToCallOffsHref(selectedPo));
  };
  const viewAsn = () => {
    if (selectedPo) navigate(viewAsnHref(selectedPo));
  };

  const panelTitle = selected
    ? t('supplierOrders.panel.title', { poNumber: selected.poNumber })
    : '';
  // ⚠️ **THE LABEL IS SEAT-DERIVED, BECAUSE THE ACT BEHIND IT ALREADY WAS.**
  // §84 made the ACT honest — `effectivePanelMode` collapses `editing` to
  // `detail` for a seat that does not hold `po:confirm`, so pressing this on an
  // actionable PO opens the order and renders the handoff notice. It did NOT
  // make the LABEL honest: the button still read "Confirm" / "Konfirmasi" and
  // still wore `outline`, DP-2's primary-action register. A control that says
  // Confirm and cannot confirm is the label-names-the-wrong-verb class, and a
  // handler-based census is blind to it — the handler is correct.
  //
  // ⚠️ **NO SECOND CONTROL AND NO SECOND NOTICE (§76 INTACT).** The unheld seat
  // falls back to `view`, a label this page already ships in both locales, which
  // names exactly what pressing it now does. The notice it lands on is the one
  // ALREADY THERE in the detail footer. `confirmAvailability` is seat-level, not
  // per-row, so this costs no per-row derivation.
  //
  // `createAsn` follows the same rule (IA-S01): it opens the Create-ASN wizard,
  // so a seat without `asn:create` and `asn:submit` reads View, and the row
  // opens the order, whose footer states the wait.
  const canConfirmHere = confirmAvailability.kind === 'held';

  return (
    <AppShellV2>
      <PageHeader
        breadcrumb={ORDERS_CRUMB}
        title={t('supplierOrders.header.title')}
        subtitle={t('supplierOrders.header.subtitle', { supplier: mySupplier.name })}
      />

      <PageMetaLine className="-mt-6 mb-6">
        {MY_POS.length === 1
          ? t('supplierOrders.meta.orders.one', { count: MY_POS.length })
          : t('supplierOrders.meta.orders.other', { count: MY_POS.length })}{' '}
        · {t('supplierOrders.meta.lastUpdated')} <Data>{fmtDate(maxOrderDate)}</Data>
        {/* D-CENSUS-8 — PARTLY REAL, both axes. This is the clearest case the census
            named: Confirm/Reject here genuinely dispatch through the wired
            `purchaseOrder` target, run the legality + role + field gates and write
            the DR-10 trail. A flat "Sample" would teach the reader to discount a
            true signal; a green "Live" would claim the orders are real. Both. */}
        <ProvenanceMarker capability="purchaseOrders" className="ml-3 align-middle" />
      </PageMetaLine>

      <OrdersViewSwitch persona="supplier" view="list" />

      {/* REQ-E07-08 AC-03 — this page reads SAP data; say how old it is. */}
      <SapDataAgeBanner page="purchaseOrders" className="mb-4" />

      {/* DRF-15 (BL-396) — the order of operations, once, before the table. */}
      <section
        className="bg-bg-surface border border-border-subtle rounded-lg p-4 mb-4"
        data-testid="supplier-orders-flow"
      >
        <h2 className="text-section text-text-primary mb-1">{t('supplierOrders.flow.title')}</h2>
        <p className="text-sm text-text-secondary mb-2">{t('supplierOrders.flow.intro')}</p>
        <ol className="list-decimal ml-5 space-y-1 text-sm text-text-primary">
          <li>{t('supplierOrders.flow.po')}</li>
          <li>
            {t('supplierOrders.flow.callOff')}{' '}
            <Link to="/supplier/call-offs" className="text-action hover:underline">
              {t('supplierOrders.flow.open')}
            </Link>
          </li>
          <li>
            {t('supplierOrders.flow.asn')}{' '}
            <Link to="/supplier/shipments" className="text-action hover:underline">
              {t('supplierOrders.flow.open')}
            </Link>
          </li>
          <li>
            {t('supplierOrders.flow.gr')}{' '}
            <Link to="/supplier/goods-receipts" className="text-action hover:underline">
              {t('supplierOrders.flow.open')}
            </Link>
          </li>
        </ol>
      </section>

      {/* REQ-E07-03 BR-04 — which PO this was filtered by, and the way back. */}
      <PoFilterBanner drill={drill} persona="supplier" count={1} />

      <OrdersKpis counts={counts} totalValuePending={totalValuePending} t={t} />

      <SubTabs
        options={[
          { id: 'all', label: t('supplierOrders.tab.all'), count: counts.all },
          { id: 'action', label: t('supplierOrders.tab.action'), count: counts.action },
          { id: 'progress', label: t('supplierOrders.tab.progress'), count: counts.progress },
          { id: 'completed', label: t('supplierOrders.tab.completed'), count: counts.completed }
        ]}
        value={activeTab}
        onChange={setActiveTab}
        className="mb-5"
      />

      {counts.action > 0 && activeTab !== 'completed' && (
        <div className="bg-warning-soft border-l-2 border-warning rounded px-4 py-3 mb-4 flex items-start gap-2 text-sm text-warning-hover">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <div>
            <strong>
              {counts.action === 1
                ? t('supplierOrders.banner.needConfirmation.one', {
                    count: counts.action
                  })
                : t('supplierOrders.banner.needConfirmation.other', {
                    count: counts.action
                  })}{' '}
            </strong>
            {t('supplierOrders.banner.instruction')}
          </div>
        </div>
      )}

      {/* BL-473 — one search box finds a PO number and its items. */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex-1 min-w-[240px]">
          <MaterialSearch
            mode="filter"
            query={search}
            onQueryChange={changeSearch}
            placeholder={t('supplierOrders.search.placeholder')}
            ariaLabel={t('supplierOrders.search.label')}
            testId="supplier-orders-search"
          />
        </div>
      </div>

      {canConfirmHere && counts.action > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-3" data-testid="orders-bulk-bar">
          <label className="flex items-center gap-2 text-sm text-text-primary">
            <input
              type="checkbox"
              checked={allTicked}
              onChange={toggleAll}
              disabled={eligiblePOs.length === 0}
              data-testid="orders-bulk-select-all"
            />
            {t('supplierOrders.bulk.selectAll')}
          </label>
          <span className="text-xs text-text-tertiary" data-testid="orders-bulk-count">
            {t('supplierOrders.bulk.selected', { count: tickedPOs.length })}
          </span>
          <Button
            variant="outline"
            disabled={tickedPOs.length === 0}
            onClick={() => {
              setBulkResult(null);
              setBulkOpen(true);
            }}
            data-testid="orders-bulk-open"
          >
            {t('supplierOrders.bulk.open')}
          </Button>
        </div>
      )}

      <OrdersTable
        displayPOs={displayPOs}
        itemMatchByPoId={itemMatchByPoId}
        nowIso={nowIso}
        canConfirmHere={canConfirmHere}
        asnWizard={asnWizard}
        openOrderPanel={openOrderPanel}
        handleRowAction={handleRowAction}
        bulkEligibleIds={new Set(eligiblePOs.map((po) => po.id))}
        bulkTickedIds={bulkTicked}
        onToggleBulk={toggleBulk}
        bulkReasonOf={bulkReasonOf}
        routeActionOf={routeActionOf}
        t={t}
      />

      <BulkReviewDialog
        open={bulkOpen}
        title={t('supplierOrders.bulk.dialog.title', { count: tickedPOs.length })}
        intro={t('supplierOrders.bulk.dialog.intro')}
        rows={tickedPOs.map((po) => ({
          key: po.id,
          title: po.poNumber,
          facts: po.lineItems.map(
            (l) =>
              `${l.materialCode} · ${formatNumber(l.quantity)} ${l.uom} · ${t('supplierOrders.bulk.requested', { date: fmtDate(po.requestedDeliveryDate) })}`
          )
        }))}
        confirmLabel={t('supplierOrders.bulk.confirm', { count: tickedPOs.length })}
        onConfirm={() => void runBulkConfirm()}
        onClose={() => setBulkOpen(false)}
        busy={bulkBusy}
        result={bulkResult}
      />

      <SidePanel
        open={selected !== null}
        onClose={closePanel}
        title={panelTitle}
        footerActions={
          selected && (
            <PanelFooter
              selected={selected}
              selectedLive={selectedLive}
              effectivePanelMode={effectivePanelMode}
              closePanel={closePanel}
              startEditing={startEditing}
              setPanelMode={setPanelMode}
              acknowledgeAvailability={acknowledgeAvailability}
              confirmAvailability={confirmAvailability}
              adjustAvailability={adjustAvailability}
              rejectAvailability={rejectAvailability}
              asnWizard={asnWizard}
              acknowledgeMutation={acknowledgeMutation}
              confirmMutation={confirmMutation}
              adjustMutation={adjustMutation}
              rejectMutation={rejectMutation}
              acknowledgeOrder={acknowledgeOrder}
              confirmOrder={confirmOrder}
              submitAdjust={submitAdjust}
              submitReject={submitReject}
              goToASN={goToASN}
              routeAction={selectedRouteAction}
              goToCallOffs={goToCallOffs}
              viewAsn={viewAsn}
              allQtysOk={allQtysOk}
              adjustReady={adjustReady}
              rejectCauses={rejectCauses}
              t={t}
            />
          )
        }
      >
        {selected && (
          <div className="space-y-6">
            <KeyFacts
              selected={selected}
              selectedLive={selectedLive}
              nowIso={nowIso}
              nextAct={nextAct}
              t={t}
            />

            <SingleDeliveryFacts
              po={selectedLive ?? selected}
              callOffs={callOffs}
              receipts={receipts}
            />

            <LineItemsSection
              selected={selectedLive ?? selected}
              effectivePanelMode={effectivePanelMode}
              confirmedQtyRaws={confirmedQtyRaws}
              setConfirmedQtyRaws={setConfirmedQtyRaws}
              lineReads={lineReads}
              lineBounds={lineBounds}
              rejectDrafts={rejectDrafts}
              updateRejectDraft={updateRejectDraft}
              rejectedLines={rejectedLines}
              rejectAll={rejectAll}
              adjustReasons={adjustReasons}
              reasonLabel={reasonLabel}
              t={t}
            />

            {effectivePanelMode === 'editing' && (
              <DeliveryNotesSection
                deliveryDate={deliveryDate}
                setDeliveryDate={setDeliveryDate}
                notes={notes}
                setNotes={setNotes}
                hasQtyChange={hasQtyChange}
                hasDateChange={hasDateChange}
                t={t}
              />
            )}

            {effectivePanelMode === 'adjusting' && (
              <AdjustForm
                selected={selectedLive ?? selected}
                adjustDrafts={adjustDrafts}
                adjustLines={adjustLines}
                updateDraft={updateDraft}
                rejectDrafts={rejectDrafts}
                updateRejectDraft={updateRejectDraft}
                rejectedLines={rejectedLines}
                rejectAll={rejectAll}
                adjustReasons={adjustReasons}
                reasonLabel={reasonLabel}
                responseComment={responseComment}
                setResponseComment={setResponseComment}
                t={t}
              />
            )}

            {effectivePanelMode === 'rejecting' && (
              <RejectForm
                rejectCauseCodes={rejectCauseCodes}
                rejectCauses={rejectCauses}
                setRejectCauses={setRejectCauses}
                reasonLabel={reasonLabel}
                responseComment={responseComment}
                setResponseComment={setResponseComment}
                t={t}
              />
            )}

            {effectivePanelMode === 'detail' && (
              <DetailSections
                selected={selected}
                selectedLive={selectedLive}
                shippingAvailability={shippingAvailability}
                completionDate={completionDate}
                setCompletionDate={setCompletionDate}
                saveCompletionDate={saveCompletionDate}
                shippingMutation={shippingMutation}
                asns={asns}
                t={t}
              />
            )}

            {effectivePanelMode === 'confirmed' && (
              <ConfirmedSummary
                selected={selected}
                routeAction={selectedRouteAction}
                confirmedAt={confirmedAt}
                deliveryDate={deliveryDate}
                totalConfirmedQty={totalConfirmedQty}
                notes={notes}
                t={t}
              />
            )}
          </div>
        )}
      </SidePanel>
    </AppShellV2>
  );
};

/**
 * Purchase orders (P-02): the Summary view by default, the List view for
 * `?view=list` or any list parameter (`tab`, `po`, `focus`, …), so every link
 * written for the list still lands on it.
 * @type {React.FC}
 */
const SupplierOrders = () =>
  useOrdersView() === 'summary' ? <SupplierOrderSummary /> : <SupplierOrdersList />;

export default SupplierOrders;
