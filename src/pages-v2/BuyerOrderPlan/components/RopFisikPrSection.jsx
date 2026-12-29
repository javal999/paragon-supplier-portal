/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import Table from '@components/ui-v2/Table';
import TableHeader, { TableHeaderCell } from '@components/ui-v2/TableHeader';
import TableRow from '@components/ui-v2/TableRow';
import TableCell from '@components/ui-v2/TableCell';
import Data from '@components/ui-v2/Data';
import StatusPill from '@components/ui-v2/StatusPill';
import { formatDate, formatNumber } from '@lib/format';
import { useRopFisikPrRecommendations } from '@services/query/hooks';
import BasisLine from '@components/forecast/BasisLine';
import { callOffHref } from '../../inventory/inventoryLinks';
import {
  RopFisikNoNeedDate,
  RopFisikNotYet,
  TriggerProvisional,
  TriggerRefreshNote
} from '../../callOffs/ropFisikTrigger';

// ─────────────────────────────────────────────────────────────────────────────
// BL-199 (DRC-13 BR-02) — on What to order, beside CAP-12's "New PO needed":
// a material whose PTI SOH reached ROP Fisik with no umbrella PO balance left
// for what it needs. The hub recommends "Create a PR in SAP for N"; the planner
// creates it in SAP, and the hub posts nothing (Owner F2). Every figure is the
// trigger's, stored with its rules version (DRC-D16); none is computed here.
// The section shows while a recommendation is open; otherwise a line says no
// call-off was drafted at ROP Fisik yet and when the trigger last checked (U-04, BL-252).
// FSR-D1 (BL-237): the trigger reads the hub sample (SAP stock, ROP Fisik,
// the hub's POs), the PLAN OF RECORD; the basis line says so.
// ─────────────────────────────────────────────────────────────────────────────

/** @type {React.FC} */
const PrRecommendations = () => {
  const { t } = useTranslation();
  const query = useRopFisikPrRecommendations();
  const items = query.data?.items ?? [];
  // U-04 (BL-252): no recommendation open — say whether the trigger has run.
  if (items.length === 0) return <RopFisikNotYet testId="op-rop-fisik-pr-empty" className="mb-6" />;
  return (
    <section
      className="bg-bg-surface border border-border-subtle rounded-lg p-4 mb-6"
      data-testid="op-rop-fisik-pr"
    >
      <h2 className="text-section text-text-primary mb-1">{t('co.trigger.pr.title')}</h2>
      <p className="text-xs text-text-tertiary mb-1">{t('co.trigger.pr.intro')}</p>
      <BasisLine standing="planOfRecord" className="mb-1" />
      <TriggerRefreshNote testId="op-rop-fisik-pr-refresh" />
      <TriggerProvisional testId="op-rop-fisik-pr-provisional" />
      <Table>
        <TableHeader>
          <TableHeaderCell>{t('co.trigger.pr.col.material')}</TableHeaderCell>
          <TableHeaderCell className="text-right" term="triggerSoh" />
          <TableHeaderCell className="text-right" term="ropFisik" />
          <TableHeaderCell className="text-right" term="maxStock" />
          <TableHeaderCell>{t('co.trigger.pr.col.recommendation')}</TableHeaderCell>
        </TableHeader>
        <tbody>
          {items.map((r) => {
            const f = r.figures.value;
            return (
              <TableRow key={r.materialCode} data-testid={`op-rop-fisik-pr-${r.materialCode}`}>
                <TableCell className="align-top">
                  <Data>{r.materialCode}</Data>
                  <span className="text-xs text-text-tertiary"> {r.materialLabel}</span>
                </TableCell>
                <TableCell className="align-top text-right">
                  <Data>{formatNumber(f.soh)}</Data>
                </TableCell>
                <TableCell className="align-top text-right">
                  <Data>{f.ropFisik === null ? '—' : formatNumber(f.ropFisik)}</Data>
                  {/* BL-482c — PTI's event stock part, as stored on the recommendation. */}
                  {(f.eventStock ?? []).map((part) => (
                    <span
                      key={`${part.supplierId}-${part.kind}`}
                      className="block text-xs text-text-tertiary"
                      data-testid={`op-rop-fisik-pr-event-stock-${r.materialCode}-${part.kind}`}
                    >
                      {t('eventStock.includes', {
                        quantity: formatNumber(part.pti),
                        event: t(`eventStock.kind.${part.kind}`)
                      })}
                    </span>
                  ))}
                </TableCell>
                <TableCell className="align-top text-right">
                  <Data>{f.max === null ? '—' : formatNumber(f.max)}</Data>
                  {f.maxSource === 'calculated' ? (
                    <span
                      className="block text-xs text-text-tertiary"
                      data-testid={`op-rop-fisik-pr-max-source-${r.materialCode}`}
                    >
                      {t('co.trigger.maxCalculated')}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className="align-top">
                  <StatusPill variant="warning">
                    {t('co.trigger.pr.create', { qty: formatNumber(r.prQty), uom: r.uom })}
                  </StatusPill>
                  <span className="block text-xs text-text-tertiary mt-1">
                    {t('co.trigger.pr.since', { date: formatDate(r.recommendedAt) })}
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </tbody>
      </Table>
    </section>
  );
};

/** @type {React.FC} */
const RopFisikPrSection = () => {
  const navigate = useNavigate();
  return (
    <>
      {/* BL-487 — a PO line with no draft, because its need date could not be calculated. */}
      <RopFisikNoNeedDate
        testId="op-no-need-date"
        className="mb-6"
        onCreate={(l) => navigate(callOffHref(l.supplierId, l.materialCode, l.lineId))}
      />
      <PrRecommendations />
    </>
  );
};

export default RopFisikPrSection;
