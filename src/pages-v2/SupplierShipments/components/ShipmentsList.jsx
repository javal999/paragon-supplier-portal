import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Table from '@components/ui-v2/Table';
import TableHeader, { TableHeaderCell } from '@components/ui-v2/TableHeader';
import MaterialSearch, {
  bestLineMatch,
  documentNumberMatches,
  useMaterialMatcher
} from '@components/ui-v2/MaterialSearch';
/** @import { LineMatch } from '@components/ui-v2/MaterialSearch' */
import { useVerbAvailabilities } from '@hooks/useVerbAvailability';
import { statusLabelKey } from '@lib/statusLabel';
/** @import { ASN, CallOff, PurchaseOrder } from '@services/data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { StatusFilter } from '../const' */
import { asnCoversPo, asnPoNumbers, isActiveAsn } from '@services/transitions/fulfilmentRules';
import {
  poRoute,
  singleDeliveryActiveAsn,
  singleDeliveryFinished
} from '@services/transitions/poDeliveryRoute';
import { PicFilter, usePicFilter } from '../../materials/picDisplay';
import AsnDetailRow from './AsnDetailRow';
import AsnRow from './AsnRow';
import PendingAsnPanel from './PendingAsnPanel';

/**
 * @typedef {object} ShipmentsListProps
 * @property {ASN[]} asns
 * @property {StatusFilter} statusFilter
 * @property {Set<string>} expanded
 * @property {(asnNumber: string) => void} onToggleExpand
 * @property {(asnNumber: string) => void} onSubmitAsn
 * @property {(asnNumber: string) => void} onCancelAsn
 * @property {(poId: string) => void} onCreateAsnForPO
 * @property {(po: PurchaseOrder) => void} onGoToCallOffs
 * @property {PurchaseOrder[]} confirmedPOs
 * @property {readonly CallOff[]} callOffs
 * @property {readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'status'>[]} receipts
 */

/**
 * The "My shipments" tab: the awaiting-ASN panel for confirmed POs with no
 * ASN, then the ASN table filtered by the KPI status and the PIC filter. It
 * asks the seat for each ASN verb once and hands each row its own answer.
 * @type {React.FC<ShipmentsListProps>}
 */
const ShipmentsList = ({
  asns,
  statusFilter,
  expanded,
  onToggleExpand,
  onSubmitAsn,
  onCancelAsn,
  onCreateAsnForPO,
  onGoToCallOffs,
  confirmedPOs,
  callOffs,
  receipts
}) => {
  const { t } = useTranslation();
  // Material C4 — the PIC filter (by name: a supplier never sees the code). An
  // ASN is kept when any of its lines is that controller's material.
  const pic = usePicFilter();
  // BL-473 — one search box finds an ASN, PO or tracking number, or an item of
  // its lines (material code, material name, or the supplier's own trade name).
  const [search, setSearch] = useState('');
  const matchOf = useMaterialMatcher();
  // ⚠️ TWO VERBS, TWO SLOTS — never one notice speaking for both (§76). They
  // are co-reachable on this page: a supplier with a confirmed PO and a draft
  // ASN sees the create row and the submit cell at the same time, so a single
  // collapsed notice would name an owner for an act the reader was not looking
  // at. Both atoms belong to FULFILMENT, and they are asked separately anyway
  // so the answer stays right if the lanes ever diverge.
  const asnVerbs = useVerbAvailabilities(
    /** @type {const} */ ({
      create: 'asn:create',
      submit: 'asn:submit',
      // `asn:flag` is a `receiving` atom and this is the supplier side, so this
      // answer is `withheld` for every seat that can reach this page. It is asked
      // through the SAME resolver as the other two rather than hardcoded to a
      // notice: the day a supplier lane is granted the atom, the surface follows
      // the bundles instead of contradicting them.
      resolve: 'asn:flag',
      // REQ-E07-04 — withdrawing a notice before receipt.
      cancel: 'asn:cancel'
    })
  );
  const filtered = useMemo(() => {
    const inFilter = (
      statusFilter === 'All' ? asns : asns.filter((a) => a.status === statusFilter)
    ).filter((a) => pic.filter === '' || a.lineItems.some((li) => pic.matches(li.mrpController)));
    const q = search.trim();
    if (q === '')
      return inFilter.map((asn) => ({ asn, match: /** @type {LineMatch | null} */ (null) }));
    /** @type {Array<{ asn: ASN; match: LineMatch | null }>} */
    const out = [];
    for (const asn of inFilter) {
      if (
        documentNumberMatches(q, [
          asn.asnNumber,
          asn.poReference,
          ...asnPoNumbers(asn),
          asn.trackingNumber
        ])
      ) {
        out.push({ asn, match: null });
        continue;
      }
      const hit = bestLineMatch(
        q,
        (asn.lineItems ?? []).map((li) => ({ code: li.materialCode, description: li.description })),
        asn.supplierId,
        matchOf
      );
      if (hit !== null) out.push({ asn, match: hit });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the two members read are listed; `pic` itself is rebuilt each render
  }, [statusFilter, asns, pic.filter, pic.matches, search, matchOf]);

  const pendingPOs = useMemo(() => {
    return confirmedPOs.filter((po) => {
      if (poRoute(po, callOffs) === 'callOffs') {
        return !asns.some((a) => asnCoversPo(a, po.poNumber) && isActiveAsn(a));
      }
      if (singleDeliveryFinished(po, callOffs, receipts)) return false;
      return !singleDeliveryActiveAsn(po, callOffs, asns, receipts);
    });
  }, [confirmedPOs, asns, callOffs, receipts]);

  return (
    <div className="flex flex-col gap-5">
      {pendingPOs.length > 0 && (
        <PendingAsnPanel
          pendingPOs={pendingPOs}
          create={asnVerbs.create}
          onCreateAsnForPO={onCreateAsnForPO}
          onGoToCallOffs={onGoToCallOffs}
          callOffs={callOffs}
        />
      )}

      <div className="bg-bg-surface border border-border-subtle rounded-lg shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-border-subtle flex items-center justify-between flex-wrap gap-2">
          {/* BL-84 (WCAG 1.3.1): this page's h1 is the PageHeader title, so a
              section heading must be an h2 — the h3 here skipped a level. */}
          <h2 className="text-section text-text-primary">
            {t('supplierShipments.list.heading')}
            {statusFilter !== 'All' && (
              <span className="text-text-tertiary font-normal ml-2 text-xs">
                ·{' '}
                {t('supplierShipments.list.filteredBy', {
                  status: t(statusLabelKey(statusFilter) ?? statusFilter)
                })}
              </span>
            )}
          </h2>
          <PicFilter
            refs={asns.flatMap((a) => a.lineItems.map((li) => li.mrpController))}
            persona="supplier"
            filter={pic.filter}
            setFilter={pic.setFilter}
            myCode={pic.myCode}
          />
        </div>
        {/* BL-473 — one search box finds an ASN, PO or tracking number and its items. */}
        <div className="px-5 pb-3">
          <MaterialSearch
            mode="filter"
            query={search}
            onQueryChange={setSearch}
            placeholder={t('supplierShipments.search.placeholder')}
            ariaLabel={t('supplierShipments.search.label')}
            testId="supplier-shipments-search"
          />
        </div>
        <Table>
          <TableHeader>
            <TableHeaderCell pin="left">{t('supplierShipments.col.asn')}</TableHeaderCell>
            <TableHeaderCell pin="left">{t('supplierShipments.col.poRef')}</TableHeaderCell>
            <TableHeaderCell pin="left">{t('supplierShipments.col.status')}</TableHeaderCell>
            <TableHeaderCell>{t('supplierShipments.col.carrier')}</TableHeaderCell>
            <TableHeaderCell>{t('supplierShipments.col.tracking')}</TableHeaderCell>
            <TableHeaderCell>{t('supplierShipments.col.eta')}</TableHeaderCell>
            <TableHeaderCell className="text-right">
              {t('supplierShipments.col.actions')}
            </TableHeaderCell>
            <TableHeaderCell pin="right" className="w-8">
              <span className="sr-only">{t('supplierShipments.aria.expand')}</span>
            </TableHeaderCell>
          </TableHeader>
          <tbody>
            {filtered.map(({ asn, match }) => {
              const isOpen = expanded.has(asn.asnNumber);
              return (
                <React.Fragment key={asn.asnNumber}>
                  <AsnRow
                    asn={asn}
                    match={match}
                    isOpen={isOpen}
                    asnVerbs={asnVerbs}
                    onToggleExpand={onToggleExpand}
                    onSubmitAsn={onSubmitAsn}
                    onCancelAsn={onCancelAsn}
                  />
                  {isOpen && (
                    <AsnDetailRow asn={asn} submitHeld={asnVerbs.submit.kind === 'held'} />
                  )}
                </React.Fragment>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-sm text-text-tertiary py-10">
                  {t('supplierShipments.list.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
    </div>
  );
};

export default ShipmentsList;
