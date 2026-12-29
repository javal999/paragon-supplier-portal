// ────────────────────────────────────────────────────────────────────────────
// SCENARIO S3 — raw material RM-STEAR-7300 from sup-002, with a December 2026
// chain: one PO, one call-off, one delivered ASN, one posted GR and the
// Expeditor's inbound acknowledgment.
//
// The pack's clock is 2026-12-07 (W50). The sample's first STEAR order
// (PO-2025-00116, partially delivered) stays first; this December order is a
// later one, so the NPD tag the sample reads is not re-decided by this seed.
//
// S6 reuses these records: its no-consumption read and NPD branch sit on the
// same pair. S4 reuses the S2 packaging chain; no new S4 records are needed.
// ────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, InboundAcknowledgment, PurchaseOrder } from '../../../types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { NO_PERSON } from '@context/noPerson';
import { ChannelType, POStatus } from '../../../types';
import { callOffLineOf, withCallOffLines } from '../../../../transitions/callOffLines';
import { withShippedBatchData } from '../shippedBatchData';

const SUPPLIER = Object.freeze({
  id: 'sup-002',
  name: 'PT Sample Specialty Fats'
});
const MATERIAL = Object.freeze({
  code: 'RM-STEAR-7300',
  label: 'Stearic Acid — Double Pressed (Halal)',
  uom: 'KG'
});
const ORDER_DATE = '2026-12-01';
const DELIVERY_DATE = '2027-01-31';
const PACK_WEEK = '2026-12-07';

/** @type {readonly PurchaseOrder[]} */
export const SCENARIO_S3_PURCHASE_ORDERS = Object.freeze([
  {
    id: 'po-s3-1',
    poNumber: 'PO-2026-01933',
    sourceOfSupply: 'Outline Agreement (scenario S3 sample)',
    supplierId: SUPPLIER.id,
    supplierName: SUPPLIER.name,
    status: POStatus.CONFIRMED,
    channel: ChannelType.WEB,
    currency: 'IDR',
    totalValue: 10_000 * 42_000,
    orderDate: ORDER_DATE,
    requestedDeliveryDate: DELIVERY_DATE,
    confirmedDeliveryDate: DELIVERY_DATE,
    daysOverdue: 0,
    acknowledgmentTimeHours: 5,
    lineItems: [
      {
        id: 'li-po-s3-1',
        materialCode: MATERIAL.code,
        description: MATERIAL.label,
        quantity: 10_000,
        uom: MATERIAL.uom,
        unitPrice: 42_000,
        confirmedQty: 10_000
      }
    ]
  }
]);

/**
 * @param {PurchaseOrder} po
 * @param {number} quantity
 * @param {string} needDate
 * @returns {CallOff}
 */
const callOff = (po, quantity, needDate) => {
  const line = po.lineItems[0];
  return withCallOffLines(
    {
      id: 'co-s3-1',
      callOffNumber: 'CO-2026-0058',
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      description: line.description,
      uom: line.uom,
      unitPrice: line.unitPrice,
      currency: 'IDR',
      needDate,
      type: 'forecast',
      status: 'Confirmed',
      releasedAt: `${PACK_WEEK}T02:00:00.000Z`,
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity, date: needDate }],
        confirmedAt: `${PACK_WEEK}T03:00:00.000Z`,
        approval: 'auto'
      },
      dispatches: [],
      notes: []
    },
    [callOffLineOf(po, line, quantity)]
  );
};

/** @type {readonly CallOff[]} */
const S3_CALL_OFF_RAW = [callOff(SCENARIO_S3_PURCHASE_ORDERS[0], 5_000, '2026-12-10')];

/** @type {readonly ASN[]} */
export const SCENARIO_S3_ASNS = Object.freeze([
  {
    asnNumber: 'ASN-2026-01933',
    supplierId: SUPPLIER.id,
    poReference: SCENARIO_S3_PURCHASE_ORDERS[0].poNumber,
    sequence: '33',
    externalId: 'SJ-ASN-2026-01933',
    callOffId: 'co-s3-1',
    callOffFinal: true,
    status: 'Delivered',
    carrier: 'Own truck (scenario sample)',
    trackingNumber: 'TRK-01933',
    shipDate: '2026-12-08',
    eta: '2026-12-10',
    details: {
      originCity: 'Bekasi, ID',
      destinationWarehouse: 'Paragon Plant J6',
      totalCartons: 1,
      grossWeightKg: 5_000,
      temperatureRequirement: 'Ambient'
    },
    lineItems: [
      {
        materialCode: MATERIAL.code,
        description: MATERIAL.label,
        orderedQty: 5_000,
        shippedQty: 5_000,
        lotNumber: 'S3-STEAR-2612',
        uom: MATERIAL.uom
      }
    ]
  }
]);

/** BL-463b — the batch data of the ASN that already shipped. */
/** @type {readonly CallOff[]} */
export const SCENARIO_S3_CALL_OFFS = Object.freeze([
  withShippedBatchData(S3_CALL_OFF_RAW[0], SCENARIO_S3_ASNS[0], {
    manufacturingDate: '2026-11-20',
    expiryDate: '2027-09-30'
  })
]);

/** @type {readonly GoodsReceipt[]} */
export const SCENARIO_S3_GOODS_RECEIPTS = Object.freeze([
  {
    id: 'gr-s3-1',
    grNumber: 'GR-2026-1932',
    asnId: SCENARIO_S3_ASNS[0].asnNumber,
    asnNumber: SCENARIO_S3_ASNS[0].asnNumber,
    poNumber: SCENARIO_S3_PURCHASE_ORDERS[0].poNumber,
    supplierId: SUPPLIER.id,
    supplierName: SUPPLIER.name,
    receivedDate: '2026-12-10',
    receivedBy: 'Warehouse Supervisor',
    status: 'Posted to SAP',
    inspectionResults: [
      {
        materialCode: MATERIAL.code,
        description: MATERIAL.label,
        qtyExpected: 5_000,
        qtyReceived: 5_000,
        qtyAccepted: 5_000,
        qtyRejected: 0,
        visualCheck: 'Pass',
        packagingCheck: 'Pass'
      }
    ],
    disposition: 'Accept',
    sapMaterialDoc: 'MAT-DOC-5019320',
    notes: 'Scenario S3 sample: the December raw-material call-off received in full.'
  }
]);

/** @type {readonly InboundAcknowledgment[]} */
export const SCENARIO_S3_INBOUND_ACKS = Object.freeze([
  {
    asnNumber: SCENARIO_S3_ASNS[0].asnNumber,
    supplierId: SUPPLIER.id,
    acknowledgedBy: NO_PERSON,
    seatRoles: Object.freeze(['expeditor']),
    acknowledgedAt: '2026-12-10T02:00:00.000Z'
  }
]);

/** S6's shared chain: S3's STEAR records, named for the trace. */
export const SCENARIO_S3_SHARED = Object.freeze({
  purchaseOrder: SCENARIO_S3_PURCHASE_ORDERS[0],
  callOff: SCENARIO_S3_CALL_OFFS[0],
  asn: SCENARIO_S3_ASNS[0],
  goodsReceipt: SCENARIO_S3_GOODS_RECEIPTS[0],
  inboundAck: SCENARIO_S3_INBOUND_ACKS[0]
});
