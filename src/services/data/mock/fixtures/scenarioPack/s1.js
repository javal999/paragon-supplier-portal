// ────────────────────────────────────────────────────────────────────────────
// SCENARIO S1 — one physical item (a PET bottle) under two SAP codes, one
// supplier (sup-007), with a December 2026 chain per code: one PO, one
// call-off, one delivered ASN, one posted GR and one inbound acknowledgment.
//
// The pack's clock is 2026-12-07 (W50). The two codes are PK-PETB-8801
// (Wardah bottle) and PK-PETB-8802 (Emina bottle), the sample's two codes for
// the same supplier. The chain is drawn on NEW December POs; the 2025 sample
// orders are not reused as blankets at the December clock.
//
// S2 reuses the 8801 records here for its sup-007 side and adds sup-012's own
// chain in `s2.js`.
// ────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, InboundAcknowledgment, PurchaseOrder } from '../../../types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { NO_PERSON } from '@context/noPerson';
import { ChannelType, POStatus } from '../../../types';
import { callOffLineOf, withCallOffLines } from '../../../../transitions/callOffLines';
import { withShippedBatchData } from '../shippedBatchData';

const SUPPLIER = Object.freeze({
  id: 'sup-007',
  name: 'PT Sample Packaging Indonesia'
});
const ORDER_DATE = '2026-12-01';
const DELIVERY_DATE = '2027-01-31';
const PACK_WEEK = '2026-12-07';

/**
 * A December umbrella PO for one code.
 * @param {string} id
 * @param {string} poNumber
 * @param {string} materialCode
 * @param {string} description
 * @param {number} quantity
 * @param {number} unitPrice
 * @returns {PurchaseOrder}
 */
const po = (id, poNumber, materialCode, description, quantity, unitPrice) => ({
  id,
  poNumber,
  sourceOfSupply: 'Outline Agreement (scenario S1 sample)',
  supplierId: SUPPLIER.id,
  supplierName: SUPPLIER.name,
  status: POStatus.CONFIRMED,
  channel: ChannelType.WEB,
  currency: 'IDR',
  totalValue: quantity * unitPrice,
  orderDate: ORDER_DATE,
  requestedDeliveryDate: DELIVERY_DATE,
  confirmedDeliveryDate: DELIVERY_DATE,
  daysOverdue: 0,
  acknowledgmentTimeHours: 5,
  lineItems: [
    {
      id: `li-${id}`,
      materialCode,
      description,
      quantity,
      uom: 'PCS',
      unitPrice,
      confirmedQty: quantity
    }
  ]
});

/** @type {readonly PurchaseOrder[]} */
export const SCENARIO_S1_PURCHASE_ORDERS = Object.freeze([
  po(
    'po-s1-8801',
    'PO-2026-01930',
    'PK-PETB-8801',
    'PET Bottle 200ml Frosted — Wardah Series',
    50_000,
    1_600
  ),
  po(
    'po-s1-8802',
    'PO-2026-01931',
    'PK-PETB-8802',
    'PET Bottle 100ml Clear — Emina Series',
    50_000,
    1_233
  )
]);

/**
 * One confirmed call-off on a December PO line.
 * @param {PurchaseOrder} poRow
 * @param {string} id
 * @param {string} number
 * @param {number} quantity
 * @param {string} needDate
 * @returns {CallOff}
 */
const callOff = (poRow, id, number, quantity, needDate) => {
  const line = poRow.lineItems[0];
  return withCallOffLines(
    {
      id,
      callOffNumber: number,
      supplierId: poRow.supplierId,
      supplierName: poRow.supplierName,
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
    [callOffLineOf(poRow, line, quantity)]
  );
};

/** @type {readonly CallOff[]} */
const S1_CALL_OFFS_RAW = [
  callOff(SCENARIO_S1_PURCHASE_ORDERS[0], 'co-s1-8801', 'CO-2026-0055', 12_000, '2026-12-15'),
  callOff(SCENARIO_S1_PURCHASE_ORDERS[1], 'co-s1-8802', 'CO-2026-0056', 12_000, '2026-12-15')
];

/**
 * One delivered ASN for a December call-off.
 * @param {PurchaseOrder} poRow
 * @param {CallOff} callOffRow
 * @param {string} asnNumber
 * @param {string} lot
 * @returns {ASN}
 */
const asn = (poRow, callOffRow, asnNumber, lot) => ({
  asnNumber,
  supplierId: poRow.supplierId,
  poReference: poRow.poNumber,
  sequence: asnNumber.slice(-2),
  externalId: `SJ-${asnNumber}`,
  callOffId: callOffRow.id,
  callOffFinal: true,
  status: 'Delivered',
  carrier: 'Own truck (scenario sample)',
  trackingNumber: `TRK-${asnNumber.slice(-5)}`,
  shipDate: '2026-12-13',
  eta: '2026-12-15',
  details: {
    originCity: 'Bekasi, ID',
    destinationWarehouse: 'Paragon Plant J6',
    totalCartons: Math.ceil(callOffRow.quantity / 144),
    grossWeightKg: Math.round(callOffRow.quantity * 0.03),
    temperatureRequirement: 'Ambient'
  },
  lineItems: [
    {
      materialCode: poRow.lineItems[0].materialCode,
      description: poRow.lineItems[0].description,
      orderedQty: callOffRow.quantity,
      shippedQty: callOffRow.quantity,
      lotNumber: lot,
      uom: poRow.lineItems[0].uom
    }
  ]
});

/** @type {readonly ASN[]} */
const S1_ASNS_RAW = [
  asn(SCENARIO_S1_PURCHASE_ORDERS[0], S1_CALL_OFFS_RAW[0], 'ASN-2026-01930', 'S1-8801-2612'),
  asn(SCENARIO_S1_PURCHASE_ORDERS[1], S1_CALL_OFFS_RAW[1], 'ASN-2026-01931', 'S1-8802-2612')
];

/** BL-463b — the batch data of the ASN that already shipped. */
/** @type {readonly CallOff[]} */
export const SCENARIO_S1_CALL_OFFS = Object.freeze(
  S1_CALL_OFFS_RAW.map((c, i) =>
    withShippedBatchData(c, S1_ASNS_RAW[i], {
      manufacturingDate: '2026-11-20',
      expiryDate: '2027-11-30'
    })
  )
);

/** @type {readonly ASN[]} */
export const SCENARIO_S1_ASNS = Object.freeze(S1_ASNS_RAW);

/**
 * The posted receipt of one delivered ASN.
 * @param {PurchaseOrder} poRow
 * @param {ASN} asnRow
 * @param {string} id
 * @param {string} grNumber
 * @param {string} sapMaterialDoc
 * @returns {GoodsReceipt}
 */
const gr = (poRow, asnRow, id, grNumber, sapMaterialDoc) => {
  const line = poRow.lineItems[0];
  const qty = asnRow.lineItems[0].shippedQty;
  return {
    id,
    grNumber,
    asnId: asnRow.asnNumber,
    asnNumber: asnRow.asnNumber,
    poNumber: poRow.poNumber,
    supplierId: poRow.supplierId,
    supplierName: poRow.supplierName,
    receivedDate: '2026-12-15',
    receivedBy: 'Warehouse Supervisor',
    status: 'Posted to SAP',
    inspectionResults: [
      {
        materialCode: line.materialCode,
        description: line.description,
        qtyExpected: qty,
        qtyReceived: qty,
        qtyAccepted: qty,
        qtyRejected: 0,
        visualCheck: 'Pass',
        packagingCheck: 'Pass'
      }
    ],
    disposition: 'Accept',
    sapMaterialDoc,
    notes: 'Scenario S1 sample: the December call-off received in full.'
  };
};

/** @type {readonly GoodsReceipt[]} */
export const SCENARIO_S1_GOODS_RECEIPTS = Object.freeze([
  gr(
    SCENARIO_S1_PURCHASE_ORDERS[0],
    SCENARIO_S1_ASNS[0],
    'gr-s1-8801',
    'GR-2026-1930',
    'MAT-DOC-5019300'
  ),
  gr(
    SCENARIO_S1_PURCHASE_ORDERS[1],
    SCENARIO_S1_ASNS[1],
    'gr-s1-8802',
    'GR-2026-1931',
    'MAT-DOC-5019310'
  )
]);

/** @type {readonly InboundAcknowledgment[]} */
export const SCENARIO_S1_INBOUND_ACKS = Object.freeze(
  SCENARIO_S1_ASNS.map((asnRow) => ({
    asnNumber: asnRow.asnNumber,
    supplierId: SUPPLIER.id,
    acknowledgedBy: NO_PERSON,
    seatRoles: Object.freeze(['expeditor']),
    acknowledgedAt: '2026-12-15T02:00:00.000Z'
  }))
);
