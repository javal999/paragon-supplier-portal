/** @import React from 'react' */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import Tabs from '@components/ui-v2/Tabs';
import FilterChipsBar from '@components/ui-v2/FilterChipsBar';
import LoadingState from '@components/ui-v2/LoadingState';
import ErrorState from '@components/ui-v2/ErrorState';
import DataHealthChip from '@components/forecast/DataHealthChip';
import PurposeHeader from '@components/forecast/PurposeHeader';
import CycleSteps from '@components/forecast/CycleSteps';
import SimulatedDataBanner from '@components/forecast/SimulatedDataBanner';
import AboutThisPage, { CollapsedSection } from '@components/forecast/AboutThisPage';
import { forecastCrumb, forecastTitle } from '@components/forecast/forecastPages';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { usePageTab } from '@hooks/usePageTab';
import {
  useGoodsReceipts,
  useInventory,
  useOrderPlan,
  usePurchaseOrders,
  useSafetyStock,
  useSuppliers
} from '@services/query/hooks';
import { CALL_OFF_PO_STATES, allocateCallOffQuantity } from '@services/transitions/callOffRules';
/** @import { Recommendation } from '@services/engine/orderSizing' */
/** @import { WarehouseKind } from '@services/engine/types' */
/** @import { RecRow } from './utils' */
import { sdcClock } from '@services/sdc/clock';
import { useCallOffViews } from '../callOffs/callOffDisplay';
import { buildNeedDateLookup } from '../callOffs/needDateDefaults';
import { isLive } from '@services/liveness';
import { whyId } from './utils';
import { useDraftCallOff } from './hooks/useDraftCallOff';
import { useDraftGapCallOff } from './hooks/useDraftGapCallOff';
import FillChart from './components/FillChart';
import FillTable from './components/FillTable';
import PlanAsOf from './components/PlanAsOf';
import WarehouseFacts from './components/WarehouseFacts';
import WarehouseKpis from './components/WarehouseKpis';
import RecommendationsSection from './components/RecommendationsSection';
import ShortfallNotice from './components/ShortfallNotice';
import BelowDemandSection from './components/BelowDemandSection';
import RopFisikPrSection from './components/RopFisikPrSection';
import CostRatesSection from './components/CostRatesSection';
import DefinitionsSection from './components/DefinitionsSection';

// ─────────────────────────────────────────────────────────────────────────────
// ORDER PLAN — REQ-E14-05, the Material Planner's view.
//
// A page of its own rather than a column on Material requirement: that page is
// one material's netting, week by week; this one is a WAREHOUSE's plan — every
// material sharing the space, the projected fill against owned capacity and the
// 80% standard, the rented space it costs, and why each order has its size.
// The two agree by construction: Material requirement nets on these orders.
//
// Per warehouse (ENG-D7: packaging and raw material are separate): the fill
// per week under this plan, under the interim round-up it replaces, and the
// lowest any plan could reach; rented pallets and their cost at the
// PLACEHOLDER rate (ENG-D6), labelled as such; each recommendation with the
// constraint that bound it and what it saved (BR-04), last week's plan for the
// same week (BR-03) and the method that sized it (BR-02 fallback marked).
//
// BR-05: a recommendation becomes a call-off only by the planner's act. The act
// here is the EXISTING draft verb on the supplier's open umbrella line
// (`orderPlanRelease.js`); release, with the umbrella-balance check, stays on
// the Call-offs page. A seat without `calloff:plan` sees who acts instead.
// The draft carries `origin: 'engine'`; while the engine dataset is not live the
// release verb refuses it (X-03, owner decision 2026-09-23), and this page says
// so beside the button rather than letting the planner find out on release.
//
// Edge case (BL-117): a week where no plan fits even with the most rented space
// the administrator allows is counted here, with a link to Make warehouse room,
// where the planner's decision for it is recorded (FUX-D3, F-10).
//
// FUX2 B3 (F-07, F-17): each recommended order opens a "Why this quantity"
// panel (`components/forecast/WhyQuantityPanel.jsx`) with its material's
// Material requirement and Safety stock figures and its sizing, so the planner
// sees why without leaving the page. The 2 full pages stay linked above.
//
// Every figure is computed by the forecast engine at read time on its
// SYNTHETIC dataset (the `engineDataset` pill, X-03).
//
// P-12 (IA-B06) — TABS, THE DECISION FIRST. The page header, purpose line,
// step strip, simulated-data banner, plan date, warehouse choice, warehouse
// facts and KPIs stay above the tabs; below them "Orders" (recommended orders,
// the weeks that do not fit, below demand anticipation, ROP Fisik PRs), then
// "Warehouse fill" (projected fill by week), then "How it is sized" (cost
// rates, how the plan is sized, About this page). Nothing was removed; each
// block moved under a tab. The tab is `?tab=orders|fill|sizing`.
//
// FOLDER (frontend-standard Phase 5, PAGE-SPLIT-GUIDE): this file holds the
// page's queries, its state and the section order; each section is a file in
// `components/`, the draft act is `hooks/useDraftCallOff.js`, and the pure
// helpers and the 80% standard are `utils.js` / `const.js`.
// ─────────────────────────────────────────────────────────────────────────────

/** P-12 — the page's tabs, in order; the first opens by default. */
// i18n-defer: tab identifiers, not copy — each renders through t(`op.tab.${id}`)
export const ORDER_PLAN_TABS = /** @type {const} */ (['orders', 'fill', 'sizing']);

/** @type {React.FC} */
const BuyerOrderPlan = () => {
  const { t } = useTranslation();
  const query = useOrderPlan();
  const posQuery = usePurchaseOrders({ status: [...CALL_OFF_PO_STATES] });
  const receiptsQuery = useGoodsReceipts();
  const inventoryQuery = useInventory();
  const safetyStockQuery = useSafetyStock();
  const suppliersQuery = useSuppliers();
  const callOffViews = useCallOffViews();
  const planAvailability = useVerbAvailability('calloff:plan');
  const [kind, setKind] = useState(/** @type {WarehouseKind} */ ('packaging'));
  // FUX2 B3 — the one recommendation whose "Why this quantity" panel is open.
  const [whyOpen, setWhyOpen] = useState(/** @type {string | null} */ (null));
  const crumb = forecastCrumb(t, 'whatToOrder');
  const run = query.data ?? null;
  const today = sdcClock.now().slice(0, 10);
  const needDateFor = useMemo(
    () =>
      buildNeedDateLookup({
        today,
        positions: inventoryQuery.data?.items ?? [],
        safetyStock: safetyStockQuery.data ?? null,
        suppliers: suppliersQuery.data?.items ?? [],
        views: callOffViews.views
      }),
    [today, inventoryQuery.data, safetyStockQuery.data, suppliersQuery.data, callOffViews.views]
  );
  // X-03 — the registry's own answer, read at render; the verb reads it again at release.
  const releaseWithheld = !isLive('engineDataset');
  // BL-461b — a recommendation's draft spreads over the supplier's open PO
  // lines, oldest PO first, so a line never exceeds what is left on it.
  /** @param {string} supplierId @param {string} materialCode @param {number} quantity */
  const allocateDraft = (supplierId, materialCode, quantity) =>
    allocateCallOffQuantity({
      pos: posQuery.data?.items ?? [],
      callOffs: callOffViews.views.map((v) => v.callOff),
      receipts: receiptsQuery.data?.items ?? [],
      supplierId,
      materialCode,
      quantity
    });
  const { drafted, pending, needDateOf, setNeedDate, createDraft } = useDraftCallOff(
    releaseWithheld,
    needDateFor,
    allocateDraft
  );
  // CAP-12 drafts and typed need dates are held here, not in their section, so they outlive a change of tab.
  const gapDrafts = useDraftGapCallOff(needDateFor);
  const { tab, select } = usePageTab(ORDER_PLAN_TABS);

  const w = run?.warehouses.find((x) => x.kind === kind) ?? run?.warehouses[0] ?? null;
  /** @type {RecRow[]} */
  const rows = useMemo(
    () =>
      (w?.materials ?? [])
        .flatMap((m) => m.recommendations.map((rec) => ({ rec, material: m })))
        .sort(
          (a, b) =>
            a.rec.weekStart.localeCompare(b.rec.weekStart) ||
            a.rec.materialCode.localeCompare(b.rec.materialCode)
        ),
    [w]
  );

  if (
    query.isPending ||
    posQuery.isPending ||
    receiptsQuery.isPending ||
    inventoryQuery.isPending ||
    safetyStockQuery.isPending ||
    suppliersQuery.isPending ||
    callOffViews.isPending
  )
    return <LoadingState breadcrumb={crumb} />;
  if (
    query.isError ||
    posQuery.isError ||
    receiptsQuery.isError ||
    inventoryQuery.isError ||
    safetyStockQuery.isError ||
    suppliersQuery.isError ||
    callOffViews.error
  )
    return (
      <ErrorState
        breadcrumb={crumb}
        error={
          query.error ??
          posQuery.error ??
          receiptsQuery.error ??
          inventoryQuery.error ??
          safetyStockQuery.error ??
          suppliersQuery.error ??
          callOffViews.error
        }
        onRetry={() => {
          void query.refetch();
          void posQuery.refetch();
          void receiptsQuery.refetch();
          void inventoryQuery.refetch();
          void safetyStockQuery.refetch();
          void suppliersQuery.refetch();
          callOffViews.refetch();
        }}
      />
    );

  const pos = posQuery.data?.items ?? [];
  /** @type {{ id: WarehouseKind; label: string }[]} */
  const kinds = (run?.warehouses ?? []).map((x) => ({
    id: x.kind,
    label: t(`op.warehouse.${x.kind}`)
  }));
  const peak = w ? Math.max(...w.weeks.map((wk) => wk.fill ?? 0)) : 0;
  /** @param {Recommendation} r */
  const closeWhy = (r) => {
    setWhyOpen(null);
    // Focus goes back to the control that opened the panel.
    requestAnimationFrame(() => document.getElementById(`${whyId(r)}-toggle`)?.focus());
  };

  const costs = run?.costs;

  return (
    <AppShellV2>
      <PageHeader breadcrumb={crumb} title={forecastTitle(t, 'whatToOrder')} />
      <PurposeHeader page="whatToOrder" />
      <CycleSteps current="whatToOrder" />
      <SimulatedDataBanner capability="engineDataset" />
      <PlanAsOf run={run} />
      <DataHealthChip step="E14-05" className="mb-3" />

      <div className="mb-4">
        <FilterChipsBar options={kinds} value={w?.kind ?? kind} onChange={setKind} />
      </div>

      {w && (
        <>
          <WarehouseFacts w={w} />
          <WarehouseKpis w={w} peak={peak} />
        </>
      )}

      <Tabs
        tabs={ORDER_PLAN_TABS.map((id) => ({ id, label: t(`op.tab.${id}`) }))}
        active={tab}
        onChange={(id) => select(/** @type {(typeof ORDER_PLAN_TABS)[number]} */ (id))}
        className="mb-4"
      />

      <div role="tabpanel" aria-label={t(`op.tab.${tab}`)} data-testid={`op-tabpanel-${tab}`}>
        {tab === 'orders' && (
          <>
            {w ? (
              <RecommendationsSection
                rows={rows}
                pos={pos}
                whyOpen={whyOpen}
                onOpenWhy={setWhyOpen}
                onCloseWhy={closeWhy}
                drafted={drafted}
                planAvailability={planAvailability}
                pending={pending}
                releaseWithheld={releaseWithheld}
                today={today}
                needDateOf={needDateOf}
                onNeedDate={setNeedDate}
                onDraft={createDraft}
              />
            ) : null}

            {/* FUX-D3 (F-10): the decision for these weeks is made and saved on Make warehouse room. */}
            {w && w.shortfallWeeks.length > 0 ? (
              <ShortfallNotice count={w.shortfallWeeks.length} />
            ) : null}

            {/* CAP-12 — the hub's own gaps, separate from the engine's list above (brief §6). */}
            <BelowDemandSection drafts={gapDrafts} today={today} />

            {/* BL-199 (DRC-13 BR-02) — no umbrella PO balance left at ROP Fisik: a PR in SAP. */}
            <RopFisikPrSection />
          </>
        )}

        {tab === 'fill' && w ? (
          <CollapsedSection
            title={t('op.fill.title')}
            testId="op-fill"
            defaultOpen
            className="bg-bg-surface border border-border-subtle rounded-lg p-4 mb-6"
          >
            <p className="text-xs text-text-secondary mt-3 mb-1" data-testid="op-fill-basis">
              {t('op.fill.basis')}
            </p>
            <p className="text-xs text-text-tertiary mb-3">{t('op.fill.intro')}</p>
            <FillChart w={w} />
            <FillTable w={w} asOf={run?.asOf} />
          </CollapsedSection>
        ) : null}

        {tab === 'sizing' && (
          <>
            {costs && <CostRatesSection costs={costs} />}

            <DefinitionsSection />

            <AboutThisPage>
              <p>{t('op.subtitle')}</p>
              <p data-testid="op-synthetic-note">{t('op.synthetic')}</p>
            </AboutThisPage>
          </>
        )}
      </div>
    </AppShellV2>
  );
};

export default BuyerOrderPlan;
