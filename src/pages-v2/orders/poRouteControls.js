// ─────────────────────────────────────────────────────────────────────────────
// BL-475 — the supplier order controls follow the PO's delivery route.
//
// `callOffs` — Go to call-offs (the supplier's Call-offs page filtered to the
// PO). `single` — Create ASN until one active ASN exists, then View ASN; a
// finished one-delivery PO shows neither Create ASN nor a new one.
// ─────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, PurchaseOrder } from '@services/data/types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { POStatus } from '@services/data/types';
import {
  poRoute,
  singleDeliveryActiveAsn,
  singleDeliveryFinished
} from '@services/transitions/poDeliveryRoute';
import { FROM_PARAM, FROM_PO, PO_PARAM } from './orderSummaryDrill';

/** @typedef {'callOffs' | 'viewAsn' | 'createAsn' | 'view'} PoOrderAction */

/**
 * The supplier's Call-offs page, filtered to one PO (with the way back).
 * @param {Pick<PurchaseOrder, 'id'>} po
 * @returns {string}
 */
export const goToCallOffsHref = (po) =>
  `/supplier/call-offs?${PO_PARAM}=${encodeURIComponent(po.id)}&${FROM_PARAM}=${FROM_PO}`;

/**
 * The supplier's Shipments & ASN page, filtered to one PO (with the way back).
 * @param {Pick<PurchaseOrder, 'id'>} po
 * @returns {string}
 */
export const viewAsnHref = (po) =>
  `/supplier/shipments?${PO_PARAM}=${encodeURIComponent(po.id)}&${FROM_PARAM}=${FROM_PO}`;

/**
 * What the order-level control does for this PO:
 *   callOffs  — Go to call-offs (route callOffs)
 *   viewAsn   — View ASN (a single PO with an active ASN, or finished after one)
 *   createAsn — Create ASN (a single PO with none, not finished)
 *   view      — no order-level control (another status, or a finished PO with no ASN)
 * @param {PurchaseOrder | null | undefined} po
 * @param {{
 *   readonly callOffs?: readonly CallOff[];
 *   readonly asns?: readonly ASN[];
 *   readonly receipts?: readonly Pick<GoodsReceipt, 'poNumber' | 'asnNumber' | 'status' | 'inspectionResults'>[];
 * }} [data]
 * @returns {PoOrderAction}
 */
export function poOrderAction(po, { callOffs = [], asns = [], receipts = [] } = {}) {
  if (!po) return 'view';
  if (po.status !== POStatus.CONFIRMED && po.status !== POStatus.PARTIALLY_DELIVERED) return 'view';
  if (poRoute(po, callOffs) === 'callOffs') return 'callOffs';
  const active = singleDeliveryActiveAsn(po, callOffs, asns, receipts);
  if (singleDeliveryFinished(po, callOffs, receipts)) return active ? 'viewAsn' : 'view';
  return active ? 'viewAsn' : 'createAsn';
}
