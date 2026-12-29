// ────────────────────────────────────────────────────────────────────────────
// SCENARIO S2 — one material (PK-PETB-8801) supplied by two suppliers,
// sup-007 (70%) and sup-012 (30%). The sup-007 side is S1's 8801 chain; this
// module adds sup-012's own December PO, call-off and in-transit ASN.
//
// The pack's clock is 2026-12-07 (W50). The share split is the forecast source
// split (0.7 / 0.3), and each supplier's chain stays separate: no sequence,
// call-off or receipt mixes the two suppliers.
// ────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, PurchaseOrder } from '../../../types' */
import { ChannelType, POStatus } from '../../../types';
import { callOffLineOf, withCallOffLines } from '../../../../transitions/callOffLines';
import { withShippedBatchData } from '../shippedBatchData';
import {
  SCENARIO_S1_ASNS,
  SCENARIO_S1_CALL_OFFS,
  SCENARIO_S1_GOODS_RECEIPTS,
  SCENARIO_S1_INBOUND_ACKS,
  SCENARIO_S1_PURCHASE_ORDERS
} from './s1';

const SUPPLIER = Object.freeze({
  id: 'sup-012',
  name: 'Sample PET Bottle Manufacturer GmbH'
});
const ORDER_DATE = '2026-12-01';
const DELIVERY_DATE = '2027-01-31';
const PACK_WEEK = '2026-12-07';

/** @type {PurchaseOrder} */
const SUP_012_PO = {
  id: 'po-s2-12',
  poNumber: 'PO-2026-01932',
  sourceOfSupply: 'Outline Agreement (scenario S2 sample)',
  supplierId: SUPPLIER.id,
  supplierName: SUPPLIER.name,
  status: POStatus.CONFIRMED,
  channel: ChannelType.WEB,
  currency: 'IDR',
  totalValue: 30_000 * 1_600,
  orderDate: ORDER_DATE,
  requestedDeliveryDate: DELIVERY_DATE,
  confirmedDeliveryDate: DELIVERY_DATE,
  daysOverdue: 0,
  acknowledgmentTimeHours: 5,
  lineItems: [
    {
      id: 'li-po-s2-12',
      materialCode: 'PK-PETB-8801',
      description: 'PET Bottle 200ml Frosted — Wardah Series',
      quantity: 30_000,
      uom: 'PCS',
      unitPrice: 1_600,
      confirmedQty: 30_000
    }
  ]
};

/** @type {readonly PurchaseOrder[]} */
export const SCENARIO_S2_PURCHASE_ORDERS = Object.freeze([SUP_012_PO]);

/** @type {CallOff} */
const SUP_012_CALL_OFF = (() => {
  const line = SUP_012_PO.lineItems[0];
  const quantity = 9_000;
  const needDate = '2026-12-16';
  return withCallOffLines(
    {
      id: 'co-s2-12',
      callOffNumber: 'CO-2026-0057',
      supplierId: SUP_012_PO.supplierId,
      supplierName: SUP_012_PO.supplierName,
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
    [callOffLineOf(SUP_012_PO, line, quantity)]
  );
})();

/** @type {readonly ASN[]} */
export const SCENARIO_S2_ASNS = Object.freeze([
  {
    asnNumber: 'ASN-2026-01932',
    supplierId: SUP_012_PO.supplierId,
    poReference: SUP_012_PO.poNumber,
    sequence: '32',
    externalId: 'SJ-ASN-2026-01932',
    callOffId: SUP_012_CALL_OFF.id,
    callOffFinal: true,
    status: 'In Transit',
    carrier: 'Own truck (scenario sample)',
    trackingNumber: 'TRK-01932',
    shipDate: '2026-12-14',
    eta: '2026-12-16',
    details: {
      originCity: 'Bekasi, ID',
      destinationWarehouse: 'Paragon Plant J6',
      totalCartons: Math.ceil(SUP_012_CALL_OFF.quantity / 144),
      grossWeightKg: Math.round(SUP_012_CALL_OFF.quantity * 0.03),
      temperatureRequirement: 'Ambient'
    },
    lineItems: [
      {
        materialCode: SUP_012_PO.lineItems[0].materialCode,
        description: SUP_012_PO.lineItems[0].description,
        orderedQty: SUP_012_CALL_OFF.quantity,
        shippedQty: SUP_012_CALL_OFF.quantity,
        lotNumber: 'S2-12-2612',
        uom: SUP_012_PO.lineItems[0].uom
      }
    ]
  }
]);

/** BL-463b — the batch data of the ASN that is in transit. */
/** @type {readonly CallOff[]} */
export const SCENARIO_S2_CALL_OFFS = Object.freeze([
  withShippedBatchData(SUP_012_CALL_OFF, SCENARIO_S2_ASNS[0], {
    manufacturingDate: '2026-11-25',
    expiryDate: '2027-11-30'
  })
]);

/**
 * S2's sup-007 side: S1's 8801 records, named here so the trace is explicit.
 * The 8801 PO is S1's first PO; the call-off, ASN, GR and acknowledgment are
 * S1's first rows.
 */
export const SCENARIO_S2_SHARED = Object.freeze({
  purchaseOrder: SCENARIO_S1_PURCHASE_ORDERS[0],
  callOff: SCENARIO_S1_CALL_OFFS[0],
  asn: SCENARIO_S1_ASNS[0],
  goodsReceipt: SCENARIO_S1_GOODS_RECEIPTS[0],
  inboundAck: SCENARIO_S1_INBOUND_ACKS[0]
});
