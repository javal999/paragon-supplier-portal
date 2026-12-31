/** @import React from 'react' */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlanningGroupLabel } from './inventory/planningGroupDisplay';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import SampleDataBadge from '@components/ui-v2/SampleDataBadge';
import NoSupplierIdentity from '@components/ui-v2/NoSupplierIdentity';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { atomsForSeat } from '@services/transitions/customRoles';
import {
  useASNs,
  useCallOffChase,
  useCapacityPlans,
  useDocuments,
  useForecastCommitments,
  useForecastVersions,
  useInventory,
  useInventoryAlerts,
  useGoodsReceipts,
  usePurchaseOrders,
  useRFQs,
  useRfiEvents,
  useRfpEvents,
  useNegotiationRounds,
  useSupplierInvoices,
  useAwards,
  useRfpAwards,
  useRfqEngagement
} from '@services/query/hooks';
import {
  outcomeShareText,
  supplierAwardNotices,
  supplierSourcingQueue
} from '@services/sourcing/supplierOutcome';
import { daysLeftText } from './SupplierRFQs/utils';
import { POStatus } from '@services/data/types';
import { documentDisplayState } from '@services/data/documentDisplayState';
import { DECLARED_PRESENT } from '@services/data/fixturePresent';
/** @import { HomeTask, TaskLane } from './home/TaskList' */
import TaskList from './home/TaskList';
/** @import { UnratedTask } from './home/severityDisplay' */
import { withSeverity } from './home/severityDisplay';
import { oneRecordOrFiltered } from './home/taskTargets';
import { supplierAlertTasks } from './home/supplierAlertTasks';
import { responseDeadline } from '@services/data/poResponseProjection';
import { effectiveDeadline } from '@services/transitions/rfxRules';
import { awaitsSupplierAnswer } from '@services/transitions/fulfilmentRules';
import { isDueWithoutHeadsUp, deliveriesAwaitingBatch } from '@services/transitions/callOffRules';
import { formatDate } from '@lib/format';
import { utAccount } from '@lib/utAccount';
import {
  poRoute,
  singleDeliveryActiveAsn,
  singleDeliveryFinished
} from '@services/transitions/poDeliveryRoute';
import { useCallOffViews } from './callOffs/callOffDisplay';
import { isCapacityConfirmationDue, planStatus } from '@services/transitions/capacityRules';
import { positionRisk, stockFreshness } from '@services/transitions/inventoryRules';
import { deadlineState } from '@services/transitions/forecastRules';
import { forecastNow } from './forecasts/forecastDisplay';
import { inventoryNow } from './inventory/inventoryDisplay';
import { sdcClock } from '@services/sdc/clock';
import { deepLink, sharedValue } from '@lib/deepLink';
import WeeklyUpdatePanel, {
  useWeeklyStatusText,
  weeklyUpdateView
} from './inventory/WeeklyUpdatePanel';
import PtiAsksBlock from './inventory/PtiAsksBlock';

// Supplier Home — "To do" (REQUIREMENTS §3.8 SC-01): what Paragon is waiting for
// from this supplier. Filters match the supplier dashboard widgets they replace.
// Severity is computed from each task's own deadlines and stock cover
// (home/taskSeverity.js), the same rule as Buyer Home — never from its type.

/** To do rows of the documents page, hidden for a user-test supplier account. */
const UT_HIDDEN_TASKS = ['certs', 'docs-requested'];

/** @type {React.FC} */
const SupplierHome = () => {
  const { t } = useTranslation();
  const groupLabel = usePlanningGroupLabel();
  const { identity } = useCurrentIdentity();
  const supplierId = identity.supplierId;
  // UCX-P1 (BL-362) — the rows follow the seat: its atoms, resolved through
  // `atomsForSeat` (a custom role included), gate the list.
  const seatAtoms = useMemo(() => atomsForSeat(identity.businessRoles), [identity.businessRoles]);
  const pos = usePurchaseOrders();
  const rfqs = useRFQs();
  // REQ-E03-02 / REQ-E03-04 / REQ-E03-05 — the RFx invitations and this
  // supplier's own negotiation thread (Phase 6a).
  const rfiEvents = useRfiEvents();
  const rfpEvents = useRfpEvents();
  const rounds = useNegotiationRounds();
  // Lane 2D follow-up — this supplier's intent per RFQ: a declined RFQ leaves
  // "RFQ invitations to answer".
  const rfqEngagement = useRfqEngagement();
  // RFx UX S-04 — this supplier's own award reads (RFQ and RFP), narrowed by
  // the read model to its own lines.
  const rfqAwards = useAwards();
  const rfpAwards = useRfpAwards();
  const invoices = useSupplierInvoices();
  const documents = useDocuments();
  const receipts = useGoodsReceipts();
  const asns = useASNs();
  // REQ-E09-03 / REQ-E09-04 — the supplier's own call-offs (the read is scoped).
  const callOffs = useCallOffViews();
  // AIB-3 (BL-351) — PTI's missing-ASN chase on this supplier's call-offs.
  const missingAsn = useCallOffChase();
  // REQ-E08-01 / 04 / 05 — the supplier's stock freshness, capacity and alerts.
  const stock = useInventory();
  const capacity = useCapacityPlans();
  const alerts = useInventoryAlerts();
  // REQ-E06-01 / REQ-E06-03 BR-06 — new versions and commitment reminders.
  const forecastLines = useForecastCommitments();
  const forecastVersions = useForecastVersions();
  // Inventory UX S-02 — the weekly status in the panel's own words.
  const weeklyStatusText = useWeeklyStatusText();

  const tasks = /** @type {HomeTask[]} */ (
    useMemo(() => {
      // One "today" for every lane, the clock the supplier pages read.
      const nowIso = sdcClock.now();
      const poItems = pos.data?.items ?? [];
      const toConfirm = poItems.filter(
        (po) => po.status === POStatus.SENT || po.status === POStatus.ACKNOWLEDGED
      );
      const readyToShip = poItems.filter((po) => po.status === POStatus.CONFIRMED);
      const asnItems = asns.data?.items ?? [];
      const callOffItems = callOffs.views.map((v) => v.callOff);
      const receiptItems = receipts.data?.items ?? [];
      // BL-475 — the Create ASN task counts only single-route POs that can still
      // create their one ASN; a callOffs PO is a Go to call-offs task.
      const singleReadyToShip = readyToShip.filter(
        (po) =>
          poRoute(po, callOffItems) === 'single' &&
          !singleDeliveryFinished(po, callOffItems, receiptItems) &&
          !singleDeliveryActiveAsn(po, callOffItems, asnItems, receiptItems)
      );
      const callOffsToShip = readyToShip.filter((po) => poRoute(po, callOffItems) === 'callOffs');
      const noNotice = poItems.filter(
        (po) =>
          (po.status === POStatus.CONFIRMED || po.status === POStatus.PARTIALLY_DELIVERED) &&
          !po.shippingNotice?.expectedCompletionDate
      );
      // RFx UX X-02 — the sourcing work, from the one derivation the menu
      // counts read too.
      const { openRfqs, openRfis, openRfps, openRounds } = supplierSourcingQueue({
        rfqs: rfqs.data?.items ?? [],
        rfis: rfiEvents.data?.items ?? [],
        rfps: rfpEvents.data?.items ?? [],
        rounds: rounds.data?.items ?? [],
        rfqEngagement: rfqEngagement.data?.items ?? [],
        supplierId: supplierId ?? null
      });
      const docs = documents.data?.items ?? [];
      const certsDue = docs.filter((doc) => {
        const state = documentDisplayState(doc, DECLARED_PRESENT);
        return state === 'expired' || state === 'expiring';
      });
      // The documents link narrows by kind; both kinds partition certsDue.
      const expired = certsDue.filter(
        (doc) => documentDisplayState(doc, DECLARED_PRESENT) === 'expired'
      );
      const expiring = certsDue.filter(
        (doc) => documentDisplayState(doc, DECLARED_PRESENT) === 'expiring'
      );
      // IA P-03 (IA-S02) — UC5 step 2: a document PTI asked for and this
      // supplier has not sent yet (the read is scoped to the supplier).
      const docsRequested = docs.filter((doc) => doc.status === 'Awaiting Upload');
      const unpaid = (invoices.data?.items ?? []).filter(
        (i) => i.status !== 'Payment Released' && i.status !== 'Remittance Received'
      );
      // REQ-E07-06 — receipts that differ from what was shipped (or had quantity
      // rejected) and still wait for this supplier's answer. Derived at read time.
      const toAnswer = (receipts.data?.items ?? []).filter((gr) =>
        awaitsSupplierAnswer(
          gr,
          asnItems.find((a) => a.asnNumber === gr.asnNumber)
        )
      );
      const returned = (invoices.data?.items ?? []).filter((i) => i.stage === 'Returned');
      const toConfirmCallOffs = callOffs.views.filter(
        (v) => v.callOff.status === 'Awaiting Confirmation'
      );
      const dueCallOffs = callOffs.views.filter((v) => isDueWithoutHeadsUp(v, callOffs.nowIso));
      // BL-463b (task 12B) — confirmed deliveries without batch data, earliest first.
      const batchDue = deliveriesAwaitingBatch(callOffs.views);
      // AIB-3 (BL-351) — the chases PTI raises on this supplier's own call-offs
      // (the read is scoped to the seat's supplier, so no filter here).
      const missingAsnChases = (missingAsn.data?.items ?? []).filter((r) => r.state === 'open');
      const positions = (stock.data?.items ?? []).filter((p) => p.supplierId === supplierId);
      const stalePositions = positions.filter(
        (p) => stockFreshness(p, inventoryNow()) !== 'current'
      );
      // Material B2 (MR-1 d step 2) — the in-hub reminder: from 09:00 WIB on the
      // working day before the cutoff, a manual supplier's materials still
      // missing this cycle. Derived, never stored.
      const weekly =
        supplierId && positions.length > 0 && !positions.some((p) => p.apiConnected)
          ? weeklyUpdateView(supplierId, positions, inventoryNow())
          : null;
      // Inventory UX S-02 (INV-D4) — for a manual supplier ONE Stock row, the
      // weekly status: it shows while the reminder is in force or any figure is
      // out of date (when either old row showed), counts the materials still
      // to send, and reads as the panel does. Its severity still weighs the
      // out-of-date figures' own stale instants and the cutoff.
      const weeklyShown =
        weekly !== null && (weekly.reminder !== null || stalePositions.length > 0);
      const weeklyMissing = weeklyShown ? weekly.status.missing : [];
      const weeklyText = weekly ? weeklyStatusText(weekly.status, positions, inventoryNow()) : null;
      const capacityDue = (capacity.data?.items ?? []).filter(isCapacityConfirmationDue);
      // UCX-P1 / UCX-F23 — "Confirm capacity" opens the group that is Not
      // started, not the first group on the page. The shared value is the
      // fallback when every due plan is merely outdated.
      const firstCapacityGroup =
        capacityDue.find((p) => planStatus(p) === 'notStarted')?.planningGroupId ??
        sharedValue(capacityDue, (p) => p.planningGroupId);
      const unviewed = (forecastVersions.data?.items ?? []).filter(
        (v) =>
          v.isCurrent && v.suppliers.some((s) => s.supplierId === supplierId && s.viewedAt === null)
      );
      const lines = forecastLines.data?.items ?? [];
      const unviewedLines = lines.filter((l) =>
        unviewed.some((v) => v.publicationId === l.publicationId)
      );
      const overdueLines = lines.filter((l) => deadlineState(l, forecastNow()) === 'overdue');
      const dueSoonLines = lines.filter((l) => deadlineState(l, forecastNow()) === 'dueSoon');
      const revisionLines = lines.filter((l) => l.state === 'revisionRequested');
      /**
       * X-02 — a Sourcing row names its nearest event and the days left to it.
       * @param {readonly { number: string; deadline: string }[]} events
       * @returns {string | undefined}
       */
      const nextEvent = (events) => {
        const next = events.slice().sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
        return next
          ? t('hub.home.nextEvent', {
              event: next.number,
              when: daysLeftText(t, next.deadline, nowIso)
            })
          : undefined;
      };
      const sid = supplierId ?? '';
      /** @type {Record<string, string | undefined>} */
      const sourcingDetail = {
        rfq: nextEvent(
          openRfqs.map((r) => ({
            number: r.rfqNumber,
            deadline: effectiveDeadline(r.responseDeadline, r.inviteeDeadlines ?? [], sid)
          }))
        ),
        'rfi-answer': nextEvent(
          openRfis.map((e) => ({
            number: e.eventNumber,
            deadline: effectiveDeadline(e.responseDeadline, e.invitedSuppliers, sid)
          }))
        ),
        'rfp-answer': nextEvent(
          openRfps.map((e) => ({
            number: e.eventNumber,
            deadline: effectiveDeadline(e.responseDeadline, e.invitedSuppliers, sid)
          }))
        ),
        'revised-quote': nextEvent(
          openRounds.map((r) => ({ number: r.rfqNumber, deadline: r.deadline }))
        )
      };
      // RFx UX S-04 (owner ruling Q3) — an award shows here from the moment it
      // is recorded, with the note that the purchase order follows from SAP;
      // once PTI raises it in SAP the order itself takes over.
      const awardRows = supplierAwardNotices({
        rfqs: rfqs.data?.items ?? [],
        rfqAwards: rfqAwards.data?.items ?? [],
        rfpAwards: rfpAwards.data?.items ?? [],
        supplierId: sid
      })
        .filter((n) => n.kind === 'awarded' && !n.raisedInSap)
        .map((n) => ({
          id: `awarded-${n.eventType}-${n.eventId}`,
          label: t('hub.home.task.sup.awarded', {
            event: n.eventNumber,
            share: outcomeShareText(t, n.shares)
          }),
          count: 1,
          severity: /** @type {const} */ ('none'),
          lane: 'sourcing',
          detail: t('hub.home.poFollowsFromSap'),
          to:
            n.eventType === 'rfq'
              ? deepLink('/supplier/rfq', { tab: 'history' })
              : deepLink('/supplier/rfp', {})
        }));

      /**
       * CR-24 — this supplier's cover against its lead time, for the materials a
       * task is about. Only figures with a lead time on record take part.
       * @param {readonly string[]} codes
       * @returns {{ daysOfCover: number; leadTimeDays: number }[]}
       */
      const coverOf = (codes) =>
        positions
          .filter((p) => codes.includes(p.materialCode))
          .flatMap((p) => {
            const { basis } = positionRisk(p);
            return basis.kind === 'leadTime'
              ? [{ daysOfCover: basis.daysOfCover, leadTimeDays: basis.leadTimeDays }]
              : [];
          });
      /** @param {readonly { lineItems: readonly { materialCode: string }[] }[]} orders */
      const poMaterials = (orders) =>
        orders.flatMap((po) => po.lineItems.map((l) => l.materialCode));

      // Each task names the deadline of every record it counts and, where it is
      // about supply, this supplier's cover against lead time. severityDisplay.js
      // decides URGENT / DUE SOON. `noDeadlineAmber` — no deadline is defined for
      // these yet, so they stay "Due soon" (amber) until one is (owner ruling).
      /** @type {UnratedTask[]} */
      const rated = [
        {
          // REQ-E07-02 — the 1-working-day response deadline.
          id: 'confirm-orders',
          act: 'po:confirm',
          lane: 'orders',
          label: t('hub.home.task.sup.confirmOrders'),
          count: toConfirm.length,
          deadlines: toConfirm.map((po) => responseDeadline(po).toISOString()),
          stock: coverOf(poMaterials(toConfirm)),
          // UCX-P1 (BL-362) — one PO opens that order (its panel), several open
          // the Action tab; SupplierOrders reads `?po=` and opens the record.
          to: oneRecordOrFiltered(
            toConfirm,
            (po) => deepLink('/supplier/orders', { po: po.id }),
            () => deepLink('/supplier/orders', { tab: 'action' })
          )
        },
        {
          // REQ-E09-03 — released call-offs waiting for this supplier's answer.
          id: 'confirm-calloffs',
          act: 'calloff:confirm',
          lane: 'orders',
          label: t('hub.home.task.sup.callOffsConfirm'),
          count: toConfirmCallOffs.length,
          deadlines: toConfirmCallOffs.map((v) => v.deadline?.toISOString() ?? v.callOff.needDate),
          stock: coverOf(toConfirmCallOffs.map((v) => v.callOff.materialCode)),
          // UCX-P1 (BL-362) — one call-off opens its panel (`?callOff=`),
          // several open the To confirm filter.
          to: oneRecordOrFiltered(
            toConfirmCallOffs,
            (v) => deepLink('/supplier/call-offs', { callOff: v.callOff.id }),
            () => deepLink('/supplier/call-offs', { status: 'toConfirm' })
          )
        },
        {
          // CR-09 — confirmed, due within 7 days, and no ASN or dispatch notice yet.
          id: 'calloffs-due',
          act: 'calloff:dispatch',
          lane: 'orders',
          label: t('hub.home.task.sup.callOffsDue'),
          count: dueCallOffs.length,
          deadlines: dueCallOffs.map((v) => v.dueDate),
          stock: coverOf(dueCallOffs.map((v) => v.callOff.materialCode)),
          to: deepLink('/supplier/call-offs', { status: 'dueSoon' })
        },
        {
          // BL-463b (task 12B) — confirmed deliveries without batch data, the
          // earliest date first. One delivery opens its call-off; several open
          // the call-off list.
          id: 'calloffs-batch',
          act: 'calloff:dispatch',
          lane: 'orders',
          label: t('hub.home.task.sup.callOffsBatch'),
          count: batchDue.length,
          deadlines: batchDue.map((d) => d.date),
          stock: coverOf(batchDue.map((d) => d.materialCode)),
          subjectsLine: batchDue
            .map((d) =>
              t('hub.home.task.sup.callOffsBatchLine', {
                number: d.callOffNumber,
                n: d.n,
                date: formatDate(d.date)
              })
            )
            .join(', '),
          to: oneRecordOrFiltered(
            batchDue,
            (d) => deepLink('/supplier/call-offs', { callOff: d.callOffId }),
            () => '/supplier/call-offs'
          )
        },
        {
          // AIB-3 (BL-351) — PTI has sent a call-off and no ASN is on it; the
          // chase is in the hub (email waits on the notification service, BL-26).
          id: 'calloffs-missing-asn',
          act: 'asn:create',
          lane: 'orders',
          label: t('hub.home.task.sup.callOffsMissingAsn'),
          count: missingAsnChases.length,
          deadlines: missingAsnChases.map((r) => r.dueAt),
          stock: coverOf(missingAsnChases.map((r) => r.materialCode)),
          // UCX-P1 / UCX-F23 — the call-offs this count is over, not the
          // unfiltered list the row used to open.
          to: deepLink('/supplier/call-offs', { status: 'missingAsn' })
        },
        {
          // REQ-E08-01 AC-05 — figures past their data-update SLA. S-02: only
          // for an API supplier, which has no weekly status; a manual supplier's
          // out-of-date figures are the weekly row's second line.
          id: 'stale-stock',
          act: 'inventorydeclaration:declare',
          lane: 'stock',
          label: t('hub.home.task.sup.staleStock'),
          count: weekly === null ? stalePositions.length : 0,
          deadlines: stalePositions.map((p) => p.staleAt),
          stock: coverOf(stalePositions.map((p) => p.materialCode)),
          to: deepLink('/supplier/inventory', { stale: 'stale' })
        },
        {
          // S-02 — "Weekly stock update · 2 of 4 sent · due Tue 1 Sept 23:59 WIB".
          id: 'weekly-update',
          act: 'inventorydeclaration:declare',
          lane: 'stock',
          label: weeklyText?.headline ?? t('inv.weekly.title'),
          count: weeklyMissing.length,
          deadlines: weekly
            ? [
                ...stalePositions.map((p) => p.staleAt ?? weekly.status.cycle.cutoff),
                weekly.status.cycle.cutoff
              ]
            : [],
          stock: coverOf([...weeklyMissing, ...stalePositions.map((p) => p.materialCode)]),
          to: '/supplier/inventory'
        },
        {
          // REQ-E08-04 — a material group with no current capacity confirmation.
          // Capacity has no weekly deadline: the supplier updates it only when it
          // changes, so the row carries no date.
          id: 'capacity-due',
          act: 'capacity:confirm',
          lane: 'stock',
          label: t('hub.home.task.sup.capacityDue'),
          count: capacityDue.length,
          deadlines: [],
          subjectsLine: capacityDue.map((p) => groupLabel(p.planningGroupId)).join(', '),
          stock: coverOf(capacityDue.flatMap((p) => p.materials)),
          // UCX-P1 / UCX-F23 — the group that is Not started, else a group
          // every due plan shares (D7, PR #74 review).
          to: deepLink('/supplier/capacity', { group: firstCapacityGroup })
        },
        {
          // REQ-E06-01 — a published version this supplier has not opened yet. No
          // view-by date exists; the version's earliest commitment deadline stands in.
          id: 'new-forecast',
          act: 'forecast:view',
          lane: 'forecast',
          // BL-242 (U-06) — a commitment task's line names its due date, not the cover.
          preferDue: true,
          label: t('hub.home.task.sup.newForecast'),
          count: unviewed.length,
          deadlines: unviewedLines.map((l) => l.dueAt),
          stock: coverOf(unviewedLines.map((l) => l.materialCode)),
          to: deepLink('/supplier/forecasts', {
            stream: sharedValue(unviewed, (v) => v.stream)
          })
        },
        {
          // REQ-E06-03 BR-06 — the reminder at the deadline.
          id: 'commitments-overdue',
          act: 'requirementresponse:submit',
          lane: 'forecast',
          // BL-242 (U-06) — a commitment task's line names its due date, not the cover.
          preferDue: true,
          label: t('hub.home.task.sup.commitmentsOverdue'),
          count: overdueLines.length,
          deadlines: overdueLines.map((l) => l.dueAt),
          stock: coverOf(overdueLines.map((l) => l.materialCode)),
          to: deepLink('/supplier/forecasts', {
            stream: sharedValue(overdueLines, (l) => l.stream)
          })
        },
        {
          // REQ-E06-03 BR-06 — the reminder at half the deadline.
          id: 'commitments-due-soon',
          act: 'requirementresponse:submit',
          lane: 'forecast',
          // BL-242 (U-06) — a commitment task's line names its due date, not the cover.
          preferDue: true,
          label: t('hub.home.task.sup.commitmentsDueSoon'),
          count: dueSoonLines.length,
          deadlines: dueSoonLines.map((l) => l.dueAt),
          stock: coverOf(dueSoonLines.map((l) => l.materialCode)),
          to: deepLink('/supplier/forecasts', {
            stream: sharedValue(dueSoonLines, (l) => l.stream)
          })
        },
        {
          // REQ-E06-03 BR-05 — the planner asked for a revision, with a note.
          id: 'commitments-revision',
          act: 'requirementresponse:submit',
          lane: 'forecast',
          // BL-242 (U-06) — a commitment task's line names its due date, not the cover.
          preferDue: true,
          label: t('hub.home.task.sup.revisionRequested'),
          count: revisionLines.length,
          deadlines: [],
          stock: coverOf(revisionLines.map((l) => l.materialCode)),
          noDeadlineAmber: true,
          to: deepLink('/supplier/forecasts', {
            stream: sharedValue(revisionLines, (l) => l.stream)
          })
        },
        {
          // REQ-E07-05 — a confirmed order still owes its expected completion date.
          id: 'shipping-notice',
          act: 'po:shipping-notice',
          lane: 'orders',
          label: t('hub.home.task.sup.shippingNotice'),
          count: noNotice.length,
          deadlines: [],
          stock: coverOf(poMaterials(noNotice)),
          noDeadlineAmber: true,
          // IA P-02 — Order summary is the `?view=summary` view of Purchase orders.
          to: deepLink('/supplier/orders', { view: 'summary' })
        },
        {
          // Ship by the confirmed delivery date (several orders carry an empty
          // one), else the requested date.
          id: 'create-asn',
          act: 'asn:create',
          lane: 'orders',
          label: t('hub.home.task.sup.createAsn'),
          count: singleReadyToShip.length,
          deadlines: singleReadyToShip.map(
            (po) => po.confirmedDeliveryDate || po.requestedDeliveryDate
          ),
          stock: coverOf(poMaterials(singleReadyToShip)),
          to: deepLink('/supplier/shipments', { tab: 'create' })
        },
        {
          // BL-475 — a confirmed callOffs PO: the supplier ships from its call-offs.
          id: 'go-to-calloffs',
          lane: 'orders',
          label: t('hub.home.task.sup.goToCallOffs'),
          count: callOffsToShip.length,
          deadlines: callOffsToShip.map(
            (po) => po.confirmedDeliveryDate || po.requestedDeliveryDate
          ),
          stock: coverOf(poMaterials(callOffsToShip)),
          to: oneRecordOrFiltered(
            callOffsToShip,
            (po) => deepLink('/supplier/call-offs', { po: po.id }),
            () => '/supplier/call-offs'
          )
        },
        {
          id: 'receipt-discrepancies',
          act: 'receiptdiscrepancy:respond',
          lane: 'orders',
          label: t('hub.home.task.sup.receiptDiscrepancies'),
          count: toAnswer.length,
          deadlines: [],
          stock: coverOf(toAnswer.flatMap((gr) => gr.inspectionResults.map((r) => r.materialCode))),
          noDeadlineAmber: true,
          to: deepLink('/supplier/goods-receipts', { status: 'awaiting' })
        },
        {
          // REQ-E07-07 — Finance returned the invoice with a reason.
          id: 'returned-invoices',
          act: 'invoice:submit',
          lane: 'money',
          label: t('hub.home.task.sup.returnedInvoices'),
          count: returned.length,
          deadlines: [],
          noDeadlineAmber: true,
          to: deepLink('/supplier/invoices', { stage: 'Returned' })
        },
        {
          // REQ-E03-03 BR-05 — this supplier's own deadline, extension included.
          id: 'rfq',
          act: 'quotation:submit',
          lane: 'sourcing',
          label: t('hub.home.task.sup.rfq'),
          count: openRfqs.length,
          deadlines: openRfqs.map((r) =>
            effectiveDeadline(r.responseDeadline, r.inviteeDeadlines ?? [], supplierId ?? '')
          ),
          to: deepLink('/supplier/rfq', { tab: 'open' })
        },
        {
          // REQ-E03-02 — an information request still to answer: invited, and no
          // SUBMITTED response (a draft is still "to answer").
          id: 'rfi-answer',
          act: 'rfiresponse:answer',
          lane: 'sourcing',
          label: t('hub.home.task.rfiToAnswer'),
          count: openRfis.length,
          deadlines: openRfis.map((e) =>
            effectiveDeadline(e.responseDeadline, e.invitedSuppliers, supplierId ?? '')
          ),
          to: '/supplier/rfi'
        },
        {
          // REQ-E03-04 — a proposal request still to answer.
          id: 'rfp-answer',
          act: 'rfpresponse:answer',
          lane: 'sourcing',
          label: t('hub.home.task.rfpToAnswer'),
          count: openRfps.length,
          deadlines: openRfps.map((e) =>
            effectiveDeadline(e.responseDeadline, e.invitedSuppliers, supplierId ?? '')
          ),
          to: '/supplier/rfp'
        },
        {
          // REQ-E03-05 — PTI asked for a revised quote and this supplier has not
          // sent one. The read already narrows the round to its own thread.
          id: 'revised-quote',
          act: 'quotation:submit',
          lane: 'sourcing',
          label: t('hub.home.task.revisedQuote'),
          count: openRounds.length,
          deadlines: openRounds.map((r) => r.deadline),
          to: '/supplier/rfq/rounds'
        },
        {
          // An expired certificate's deadline has passed; an expiring one is due
          // on its expiry date.
          id: 'certs',
          act: 'supplierdoc:upload',
          lane: 'money',
          label: t('hub.home.task.sup.certs'),
          count: certsDue.length,
          deadlines: certsDue.map((doc) => doc.expiryDate),
          // D6 (PR #74 review): narrow to whichever kind the count is entirely
          // made of. IA P-08 — when both kinds are present, `due` (expired or
          // expiring) holds the whole count, so the link never shows less.
          to: deepLink('/supplier/documents', {
            expiry:
              expired.length > 0 && expiring.length === 0
                ? 'expired'
                : expiring.length > 0 && expired.length === 0
                  ? 'expiring'
                  : 'due'
          })
        },
        {
          // IA P-03 (IA-S02) — the documents PTI asked this supplier for. No
          // deadline is recorded on the request.
          id: 'docs-requested',
          act: 'supplierdoc:submit',
          lane: 'money',
          label: t('hub.home.task.sup.docsRequested'),
          count: docsRequested.length,
          deadlines: [],
          noDeadlineAmber: true,
          to: deepLink('/supplier/documents', { status: 'awaiting-upload' })
        }
      ];
      // The inventory alerts are rows of the lanes, rated like every other row.
      const alertRows = supplierAlertTasks({
        alerts: alerts.data?.items ?? [],
        t,
        coverOf,
        groupLabel
      });
      return [
        ...withSeverity([...rated, ...alertRows], nowIso, t).map((task) =>
          sourcingDetail[task.id]
            ? { ...task, detail: sourcingDetail[task.id] }
            : // S-02 — the weekly row's second line is the panel's: "2 out of
              // date since 13 Aug", or none; its due date is in the label.
              task.id === 'weekly-update'
              ? { ...task, detail: weeklyText?.outOfDate ?? undefined }
              : task
        ),
        ...awardRows,
        // Money PTI owes this supplier, not something the supplier does: it stays
        // "To review", outside the urgency ranking, and last (`none` renders as
        // `info` but sorts below every due task).
        {
          id: 'invoices',
          lane: 'money',
          label: t('hub.home.task.sup.invoices'),
          count: unpaid.length,
          severity: /** @type {const} */ ('none'),
          to: '/supplier/invoices'
        }
      ];
    }, [
      pos.data,
      rfqs.data,
      invoices.data,
      documents.data,
      receipts.data,
      asns.data,
      callOffs.views,
      callOffs.nowIso,
      missingAsn.data,
      stock.data,
      alerts.data,
      groupLabel,
      capacity.data,
      forecastLines.data,
      forecastVersions.data,
      rfiEvents.data,
      rfpEvents.data,
      rounds.data,
      rfqEngagement.data,
      rfqAwards.data,
      rfpAwards.data,
      supplierId,
      weeklyStatusText,
      t
    ])
  );

  // RFx UX X-02 (owner ruling Q5) — the To do grouped by lane, each lane in
  // deadline order (`groupTasksByLane`). The headers reuse the menu's own names.
  /** @type {TaskLane[]} */
  const lanes = [
    { id: 'orders', label: t('hub.nav.section.supplierOrders') },
    { id: 'stock', label: t('hub.nav.sup.stock') },
    { id: 'sourcing', label: t('hub.nav.section.sourcing') },
    { id: 'forecast', label: t('hub.nav.sup.forecast') },
    { id: 'money', label: t('hub.home.lane.other') }
  ];

  // User test: a supplier account does not see the sample packaging tenders and
  // certificates, which its menu does not list either.
  const shownTasks = utAccount()
    ? tasks.filter((task) => task.lane !== 'sourcing' && !UT_HIDDEN_TASKS.includes(task.id))
    : tasks;

  if (!supplierId) return <NoSupplierIdentity />;

  return (
    <AppShellV2>
      <PageHeader
        breadcrumb={[t('hub.home.crumb'), t('hub.home.sup.title')]}
        title={t('hub.home.sup.title')}
        subtitle={t('hub.home.sup.subtitle')}
      />
      <div className="mb-4">
        <SampleDataBadge />
      </div>
      {/* Material B2 — the weekly update (manual) or the sync schedule (API). */}
      <WeeklyUpdatePanel
        supplierId={supplierId}
        positions={stock.data?.items ?? []}
        nowIso={inventoryNow()}
      />
      {/* Inventory UX S-04 (INV-D9) — PTI's asks first, above the To do lanes. */}
      <PtiAsksBlock supplierId={supplierId} />
      <TaskList tasks={shownTasks} lanes={lanes} seatAtoms={seatAtoms} scope="lanes" />
    </AppShellV2>
  );
};

export default SupplierHome;
