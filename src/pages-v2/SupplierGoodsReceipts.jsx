import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import TermLabel from '@components/ui-v2/TermLabel';
import { AlertTriangle } from 'lucide-react';
import AppShellV2 from '@components/layout-v2/AppShellV2';
import PageHeader from '@components/ui-v2/PageHeader';
import {
  OrderNotFound,
  PoFilterBanner,
  drilledPoNumber,
  usePoDrillFilter
} from './orders/PoDrillFilter';
import { receiptsForPo } from './orders/orderSummaryModel';
import SapDataAgeBanner from '@components/ui-v2/SapDataAgeBanner';
import PageMetaLine from '@components/ui-v2/PageMetaLine';
import SampleDataBadge from '@components/ui-v2/SampleDataBadge';
import StatusPill from '@components/ui-v2/StatusPill';
import Table from '@components/ui-v2/Table';
import TableHeader, { TableHeaderCell } from '@components/ui-v2/TableHeader';
import TableRow from '@components/ui-v2/TableRow';
import TableCell from '@components/ui-v2/TableCell';
import Button from '@components/ui-v2/Button';
import SidePanel from '@components/ui-v2/SidePanel';
import Data from '@components/ui-v2/Data';
import LoadingState from '@components/ui-v2/LoadingState';
import ErrorState from '@components/ui-v2/ErrorState';
import EmptyState from '@components/ui-v2/EmptyState';
import NoSupplierIdentity from '@components/ui-v2/NoSupplierIdentity';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { useUrlEnumParam } from '@hooks/useUrlEnumParam';
import FilterChipsBar from '@components/ui-v2/FilterChipsBar';
import SearchBar from '@components/ui-v2/SearchBar';
import {
  MatchedItemNote,
  bestLineMatch,
  documentNumberMatches,
  useMaterialMatcher
} from '@components/ui-v2/MaterialSearch';
/** @import { LineMatch } from '@components/ui-v2/MaterialSearch' */
import { formatDate, formatDateTime, formatNumber } from '@lib/format';
import { statusTone } from '@lib/statusTone';
import { DECLARED_PRESENT } from '@services/data/fixturePresent';
import { useASNs, useGoodsReceipts } from '@services/query/hooks';
import { useReceiptDiscrepancyAnswer } from '@services/query/commandHooks';
/** @import { ASN, GoodsReceipt } from '@services/data/types' */
/** @import { ReceiptLineComparison } from '@services/transitions' */
import {
  RECEIPT_INSPECTED_STATES,
  awaitsSupplierAnswer,
  compareReceipt,
  deriveHeaderDisposition
} from '@services/transitions';
import ReceiptToleranceNote from './receipts/ReceiptToleranceNote';

// ─────────────────────────────────────────────────────────────────────────────
// SUPPLIER GOODS RECEIPTS — REQ-E07-06 (goods receipt confirmation).
//
// The supplier's own receipts, one row per receipt against its ASN: shipped vs
// received vs rejected, the receipt date, and PTI's quality result (the result
// and rejected quantity only, never the internal checklist, BR-06). Whether a
// receipt has a discrepancy is derived at read time (BR-03 / BR-05). The
// supplier acknowledges or disputes it with a comment (AC-03).
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {readonly ReceiptLineComparison[]} rows
 * @param {'shipped' | 'received' | 'rejected'} k
 */
const sum = (rows, k) => rows.reduce((a, r) => a + r[k], 0);

// A quantity in the reader's language (BL-138): "1,234" in English, "1.234"
// in Indonesian. It was hard-coded to en-US, so Indonesian readers saw "1,234".
/** @param {number} n */
const qty = (n) => formatNumber(n);

/**
 * The quality result a supplier may see: the rolled-up disposition, or pending.
 * @param {GoodsReceipt} gr
 * @returns {string | null}
 */
const qcResult = (gr) =>
  RECEIPT_INSPECTED_STATES.includes(gr.status)
    ? (() => {
        const d = deriveHeaderDisposition(gr.inspectionResults);
        return d === 'Pending' ? null : d;
      })()
    : null;

/**
 * BL-233 — a receipt-line column header: the term's label with its (i).
 * @type {React.FC<{ term: import('@lib/glossary').TermLabelId }>}
 */
const LineHead = ({ term }) => (
  <th className="text-right py-1">
    <TermLabel term={term} />
  </th>
);

/** @type {React.FC} */
const SupplierGoodsReceipts = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const refusalText = useRefusalText();
  const { identity } = useCurrentIdentity();
  const grQuery = useGoodsReceipts();
  const asnQuery = useASNs();
  const matchOf = useMaterialMatcher();
  const answer = useReceiptDiscrepancyAnswer();
  const respondAvailability = useVerbAvailability('receiptdiscrepancy:respond');
  const [selectedId, setSelectedId] = useState(/** @type {string | null} */ (null));
  const [comment, setComment] = useState('');
  const [statusFilter, setStatusFilter] = useState(/** @type {'all' | 'awaiting'} */ ('all'));
  const [search, setSearch] = useState('');
  // Deep-link read: `?status=awaiting` narrows the "receipt discrepancies to
  // acknowledge or dispute" task to the receipts still awaiting this
  // supplier's answer.
  useUrlEnumParam(
    'status',
    /** @type {('all' | 'awaiting')[]} */ (['all', 'awaiting']),
    setStatusFilter
  );
  const crumb = [t('hub.nav.section.supplierOrders'), t('fc.gr.title')];
  // REQ-E07-03 — the drill-through filter, with the summary's own predicate.
  const drill = usePoDrillFilter();
  const drilledPo = drilledPoNumber(drill);

  const rows = useMemo(() => {
    /** @type {readonly ASN[]} */
    const asns = asnQuery.data?.items ?? [];
    const scoped =
      drilledPo === null
        ? (grQuery.data?.items ?? [])
        : receiptsForPo(grQuery.data?.items ?? [], drilledPo);
    return [...scoped]
      .sort((a, b) => b.receivedDate.localeCompare(a.receivedDate))
      .map((gr) => {
        const asn = asns.find((a) => a.asnNumber === gr.asnNumber) ?? null;
        const lines = compareReceipt(gr, asn);
        return {
          gr,
          // REQ-E07-06 — goods received with no ASN, said plainly. BL-33: judged
          // by whether the RECEIPT names an ASN, as PTI's page judges it. It
          // read `asn === null`, which is also true when the receipt names an
          // ASN this read cannot resolve, so the label sat under a printed ASN
          // number on every such row. An unresolved ASN still falls back to the
          // expected quantity in `compareReceipt`, unchanged.
          withoutAsn: !gr.asnNumber,
          lines,
          flagged: lines.some((l) => l.flagged),
          // CR-25 — a shortfall beyond tolerance keeps the receipt open (derived).
          keptOpen: lines.some((l) => l.qtyOutcome === 'shortOver'),
          awaiting: awaitsSupplierAnswer(gr, asn),
          qc: qcResult(gr)
        };
      });
  }, [grQuery.data, asnQuery.data, drilledPo]);

  // AC-03 — exactly one record behind the cell arrives OPEN, not as a list of one.
  const onlyGrId = drilledPo !== null && rows.length === 1 ? rows[0].gr.id : null;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- AC-03: a drill-down to one record opens it
    if (onlyGrId !== null) setSelectedId(onlyGrId);
  }, [onlyGrId]);

  if (!identity.supplierId) return <NoSupplierIdentity />;
  if (grQuery.isPending || asnQuery.isPending || drill.kind === 'pending')
    return <LoadingState breadcrumb={crumb} />;
  // AC-07 / AC-08 — identical refusal for an unknown PO and another supplier's.
  if (drill.kind === 'notFound') return <OrderNotFound persona="supplier" breadcrumb={crumb} />;
  if (grQuery.isError || asnQuery.isError)
    return (
      <ErrorState
        breadcrumb={crumb}
        error={grQuery.error ?? asnQuery.error}
        onRetry={() => {
          grQuery.refetch();
          asnQuery.refetch();
        }}
      />
    );
  if (rows.length === 0)
    return (
      <EmptyState
        breadcrumb={crumb}
        title={t('fc.gr.empty.title')}
        subtitle={t('fc.gr.empty.subtitle')}
        message={t('fc.gr.empty.message')}
      />
    );

  const awaiting = rows.filter((r) => r.awaiting).length;
  const selected = rows.find((r) => r.gr.id === selectedId) ?? null;

  // BL-472 — the search box and the filter chips narrow the TABLE only.
  // `awaiting` and `selected` above keep reading the full `rows`, so the chip
  // count, the warning banner and an open receipt panel do not change while
  // the user searches.
  // BL-473 — the one box also finds an item of the receipt's lines: material
  // code, material name, or the supplier's own trade name.
  /** @type {Array<(typeof rows)[number] & { match: LineMatch | null }>} */
  const visibleRows = [];
  for (const r of rows) {
    if (statusFilter === 'awaiting' && !r.awaiting) continue;
    if (documentNumberMatches(search, [r.gr.grNumber, r.gr.poNumber, r.gr.asnNumber])) {
      visibleRows.push({ ...r, match: null });
      continue;
    }
    const hit = bestLineMatch(
      search,
      r.gr.inspectionResults.map((li) => ({
        code: li.materialCode,
        description: li.description
      })),
      r.gr.supplierId,
      matchOf
    );
    if (hit !== null) visibleRows.push({ ...r, match: hit });
  }

  /** @param {string} id */
  const open = (id) => {
    setSelectedId(id);
    setComment('');
  };

  /** @param {'acknowledge' | 'dispute'} kind */
  const send = (kind) => {
    if (!selected) return;
    const grNumber = selected.gr.grNumber;
    answer.mutate(
      { receiptId: selected.gr.id, answer: kind, comment: comment.trim() },
      {
        onSuccess: (res) => {
          if (res.status === 'failed') {
            toast({
              variant: 'warning',
              title: t('fc.gr.respond.failed', { grNumber }),
              description: refusalText(res.reason) ?? res.reason ?? ''
            });
            return;
          }
          toast({ variant: 'success', title: t(`fc.gr.respond.success.${kind}`, { grNumber }) });
          setComment('');
        },
        onError: () => toast({ variant: 'error', title: t('fc.gr.respond.failed', { grNumber }) })
      }
    );
  };

  return (
    <AppShellV2>
      <PageHeader breadcrumb={crumb} title={t('fc.gr.title')} subtitle={t('fc.gr.subtitle')} />
      <PageMetaLine className="-mt-6 mb-4">
        {t('fc.gr.asOf')} <Data>{formatDate(DECLARED_PRESENT)}</Data>
        <SampleDataBadge className="ml-3 align-middle" />
      </PageMetaLine>

      {/* REQ-E07-08 AC-03 — this page reads SAP data; say how old it is. */}
      <SapDataAgeBanner page="goodsReceipts" className="mb-4" />

      {/* REQ-E07-03 BR-04 / AC-02 — the filter, and the way back. */}
      <PoFilterBanner drill={drill} persona="supplier" count={rows.length} />

      {awaiting > 0 && (
        <div
          role="status"
          data-testid="supplier-gr-discrepancy-banner"
          className="bg-warning-soft border-l-2 border-warning rounded px-4 py-3 mb-4 text-sm text-warning-hover flex items-center gap-2"
        >
          <AlertTriangle size={14} aria-hidden="true" />
          {awaiting === 1 ? t('fc.gr.banner.one') : t('fc.gr.banner.other', { count: awaiting })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex-1 min-w-[280px]">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t('fc.gr.search.placeholder')}
          />
        </div>
        <FilterChipsBar
          options={[
            { id: 'all', label: t('inv.filter.all') },
            { id: 'awaiting', label: t('fc.gr.filter.awaiting'), count: awaiting }
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      <div className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm overflow-x-auto">
        <Table>
          <TableHeader>
            <TableHeaderCell>{t('fc.gr.col.receipt')}</TableHeaderCell>
            <TableHeaderCell>{t('fc.gr.col.asn')}</TableHeaderCell>
            <TableHeaderCell>{t('fc.gr.col.po')}</TableHeaderCell>
            <TableHeaderCell>{t('fc.gr.col.receivedOn')}</TableHeaderCell>
            <TableHeaderCell className="text-right" term="supShipped" />
            <TableHeaderCell className="text-right" term="supReceived" />
            <TableHeaderCell className="text-right" term="supRejected" />
            <TableHeaderCell term="supQualityResult" />
            <TableHeaderCell term="supDiscrepancy" />
            <TableHeaderCell className="text-right">{t('fc.gr.col.action')}</TableHeaderCell>
          </TableHeader>
          <tbody>
            {visibleRows.map(
              ({ gr, lines, flagged, keptOpen, awaiting: needsAnswer, qc, withoutAsn, match }) => (
                <TableRow key={gr.id} data-testid={`supplier-gr-row-${gr.id}`}>
                  <TableCell>
                    <Data className="text-xs font-bold text-text-primary whitespace-nowrap">
                      {gr.grNumber}
                    </Data>
                    <MatchedItemNote match={match} testId={`supplier-gr-match-${gr.id}`} />
                  </TableCell>
                  <TableCell>
                    <Data className="text-xs text-text-secondary whitespace-nowrap">
                      {gr.asnNumber}
                    </Data>
                    {withoutAsn && (
                      <span
                        className="block text-xs text-warning-hover"
                        data-testid={`gr-without-asn-${gr.id}`}
                      >
                        {t('oc.drill.receipt.withoutAsn')}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Data className="text-xs text-text-secondary whitespace-nowrap">
                      {gr.poNumber}
                    </Data>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Data className="text-xs text-text-secondary">
                      {formatDate(gr.receivedDate)}
                    </Data>
                  </TableCell>
                  <TableCell className="text-right">
                    <Data>{qty(sum(lines, 'shipped'))}</Data>
                  </TableCell>
                  <TableCell className="text-right">
                    <Data>{qty(sum(lines, 'received'))}</Data>
                  </TableCell>
                  <TableCell className="text-right">
                    <Data className={sum(lines, 'rejected') > 0 ? 'text-danger font-semibold' : ''}>
                      {qty(sum(lines, 'rejected'))}
                    </Data>
                  </TableCell>
                  <TableCell>
                    {qc ? (
                      <StatusPill variant={statusTone(qc)}>{qc}</StatusPill>
                    ) : (
                      <span className="text-xs text-text-tertiary">{t('fc.gr.qc.pending')}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {gr.discrepancyResponse ? (
                      <StatusPill variant={statusTone(gr.discrepancyResponse.status)}>
                        {gr.discrepancyResponse.status}
                      </StatusPill>
                    ) : flagged ? (
                      <StatusPill variant="warning">{t('fc.gr.disc.flagged')}</StatusPill>
                    ) : (
                      <span className="text-xs text-text-tertiary">{t('fc.gr.disc.none')}</span>
                    )}
                    {keptOpen && (
                      <span
                        className="block text-xs text-warning-hover"
                        data-testid={`gr-kept-open-${gr.id}`}
                      >
                        {t('fc.gr.tol.keptOpen')}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {needsAnswer && respondAvailability.kind !== 'held' ? (
                      <HandoffNotice
                        availability={respondAvailability}
                        testId="handoff-gr-respond"
                      />
                    ) : (
                      <Button
                        variant={needsAnswer ? 'outline' : 'secondary'}
                        onClick={() => open(gr.id)}
                        aria-label={`${t(needsAnswer ? 'fc.gr.action.respond' : 'fc.gr.action.view')} ${gr.grNumber}`}
                      >
                        {t(needsAnswer ? 'fc.gr.action.respond' : 'fc.gr.action.view')}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            )}
            {visibleRows.length === 0 && (
              <tr>
                <td
                  colSpan={10}
                  className="py-10 text-center text-sm text-text-tertiary"
                  data-testid="supplier-gr-no-match"
                >
                  {t('goodsReceipt.table.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>

      <SidePanel
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title={selected ? t('fc.gr.panel.title', { grNumber: selected.gr.grNumber }) : ''}
        footerActions={
          selected?.awaiting && respondAvailability.kind === 'held' ? (
            <>
              <Button
                variant="secondary"
                disabled={answer.isPending || comment.trim() === ''}
                onClick={() => send('dispute')}
              >
                {t('fc.gr.respond.dispute')}
              </Button>
              <Button
                variant="outline"
                disabled={answer.isPending || comment.trim() === ''}
                onClick={() => send('acknowledge')}
              >
                {t('fc.gr.respond.acknowledge')}
              </Button>
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-6">
            <section>
              <h3 className="text-label text-text-tertiary uppercase mb-2">
                {t('fc.gr.panel.lines')}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-text-tertiary uppercase">
                      <th className="text-left py-1">{t('fc.asn.col.material')}</th>
                      <LineHead term="supShipped" />
                      <LineHead term="supReceived" />
                      <LineHead term="supDifference" />
                      <LineHead term="supRejected" />
                    </tr>
                  </thead>
                  <tbody>
                    {selected.lines.map((l) => (
                      <React.Fragment key={l.materialCode}>
                        <tr className="border-t border-border-subtle">
                          <td className="py-1.5">
                            <Data
                              as="div"
                              className="text-[length:var(--fs-label-3)] text-text-tertiary"
                            >
                              {l.materialCode}
                            </Data>
                            <div className="text-text-primary">{l.description}</div>
                          </td>
                          <td className="py-1.5 text-right">
                            <Data>{qty(l.shipped)}</Data>
                          </td>
                          <td className="py-1.5 text-right">
                            <Data>{qty(l.received)}</Data>
                          </td>
                          <td
                            className={`py-1.5 text-right ${l.difference !== 0 ? 'text-warning-hover font-semibold' : ''}`}
                          >
                            <Data>
                              {l.difference > 0 ? `+${qty(l.difference)}` : qty(l.difference)}
                            </Data>
                          </td>
                          <td
                            className={`py-1.5 text-right ${l.rejected > 0 ? 'text-danger font-semibold' : ''}`}
                          >
                            <Data>{qty(l.rejected)}</Data>
                          </td>
                        </tr>
                        {/* CR-25 (BL-45) — the quantity check on its own row, full width.
                            UCX-P9 (BL-370) · UCX-F25 — the supplier reads the
                            check's name, not the internal code; the rule
                            number stays on the buyer's column header. */}
                        <tr>
                          <td colSpan={5} className="pb-2">
                            <span className="text-[length:var(--fs-label-3)] text-text-tertiary">
                              <TermLabel term="grQtyCheck" />:{' '}
                            </span>
                            <ReceiptToleranceNote
                              line={l}
                              testId={`gr-qty-check-${selected.gr.id}-${l.materialCode}`}
                            />
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-text-tertiary">{t('fc.gr.panel.shippedBasis')}</p>
            </section>

            <section>
              <h3 className="text-label text-text-tertiary uppercase mb-2">
                {t('fc.gr.panel.qc')}
              </h3>
              <div className="flex items-center gap-3 text-sm">
                {selected.qc ? (
                  <StatusPill variant={statusTone(selected.qc)}>{selected.qc}</StatusPill>
                ) : (
                  <span className="text-text-tertiary">{t('fc.gr.qc.pending')}</span>
                )}
                <span className="text-text-secondary">
                  {t('fc.gr.col.rejected')}: <Data>{qty(sum(selected.lines, 'rejected'))}</Data>
                </span>
              </div>
              <p className="mt-1 text-xs text-text-tertiary">{t('fc.gr.panel.qcNote')}</p>
            </section>

            <section>
              <h3 className="text-label text-text-tertiary uppercase mb-2">
                {t('fc.gr.respond.title')}
              </h3>
              {selected.gr.discrepancyResponse ? (
                <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
                  <dt className="text-text-tertiary">{t('fc.gr.response.status')}</dt>
                  <dd>
                    <StatusPill variant={statusTone(selected.gr.discrepancyResponse.status)}>
                      {selected.gr.discrepancyResponse.status}
                    </StatusPill>
                  </dd>
                  <dt className="text-text-tertiary">{t('fc.gr.response.yourComment')}</dt>
                  <dd className="text-text-primary">{selected.gr.discrepancyResponse.comment}</dd>
                  <dt className="text-text-tertiary">{t('fc.gr.response.answeredOn')}</dt>
                  <dd>
                    <Data>{formatDateTime(selected.gr.discrepancyResponse.respondedAt)}</Data>
                  </dd>
                  {selected.gr.discrepancyResponse.status === 'Disputed' && (
                    <dd className="col-span-2 text-xs text-text-secondary">
                      {t('fc.gr.response.awaitingPti')}
                    </dd>
                  )}
                  {selected.gr.discrepancyResponse.resolutionComment && (
                    <>
                      <dt className="text-text-tertiary">{t('fc.gr.response.ptiComment')}</dt>
                      <dd className="text-text-primary">
                        {selected.gr.discrepancyResponse.resolutionComment}
                      </dd>
                    </>
                  )}
                </dl>
              ) : selected.flagged ? (
                respondAvailability.kind === 'held' ? (
                  <div className="space-y-2">
                    <p className="text-sm text-text-secondary">{t('fc.gr.respond.intro')}</p>
                    <label
                      htmlFor="gr-answer-comment"
                      className="block text-label text-text-tertiary uppercase"
                    >
                      {t('fc.gr.respond.comment')}
                    </label>
                    <textarea
                      id="gr-answer-comment"
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="w-full px-3 py-2 text-sm text-text-primary bg-white border border-border-input rounded-md focus:outline-none focus:border-action"
                    />
                  </div>
                ) : (
                  <HandoffNotice
                    availability={respondAvailability}
                    testId="handoff-gr-respond-panel"
                  />
                )
              ) : (
                <p className="text-sm text-text-secondary">{t('fc.gr.noDiscrepancy')}</p>
              )}
            </section>
          </div>
        )}
      </SidePanel>
    </AppShellV2>
  );
};

export default SupplierGoodsReceipts;
