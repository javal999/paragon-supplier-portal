// ────────────────────────────────────────────────────────────────────────────
// SCENARIO S5 — the December 2026 chain for the SSTP pair (sup-007 ×
// 2000028400): three call-offs on the umbrella PO, two ASNs, one posted goods
// receipt and the Expeditor's inbound acknowledgment.
//
// The pack's clock is 2026-12-07 (W50), never the app's August demo week. The
// call-offs are need-dated in W50, W51 and W52, so the demand anticipation read
// shows open supply in those weeks and the gap rule can carry the W51/W52
// surplus forward (BL-228).
//
// The umbrella PO and the pair's identity come from `walkthroughSstp.js`; this
// module adds only the December rows. The August walkthrough records stay where
// they are. No existing fixture is edited.
// ────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, InboundAcknowledgment } from '../../../types' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
import { NO_PERSON } from '@context/noPerson';
import { SSTP, SSTP_FIGURES, SSTP_PURCHASE_ORDER, SSTP_UNIT_PRICE_IDR } from '../walkthroughSstp';
import { callOffLineOf, withCallOffLines } from '../../../../transitions/callOffLines';
import { withShippedBatchData } from '../shippedBatchData';

/** The pack's planning week. */
const PACK_WEEK = '2026-12-07';

/**
 * A confirmed call-off on the umbrella line, need-dated in the pack's weeks.
 * @param {string} id
 * @param {string} number
 * @param {number} quantity
 * @param {string} needDate
 * @param {string} releasedAt
 * @returns {CallOff}
 */
const callOff = (id, number, quantity, needDate, releasedAt) =>
  withCallOffLines(
    {
      id,
      callOffNumber: number,
      supplierId: SSTP.supplierId,
      supplierName: SSTP.supplierName,
      description: SSTP.label,
      uom: SSTP.uom,
      unitPrice: SSTP_UNIT_PRICE_IDR,
      currency: 'IDR',
      needDate,
      type: 'forecast',
      status: 'Confirmed',
      releasedAt,
      confirmation: {
        kind: 'confirm',
        deliveries: [{ quantity, date: needDate }],
        confirmedAt: releasedAt,
        approval: 'auto'
      },
      dispatches: [],
      notes: []
    },
    [callOffLineOf(SSTP_PURCHASE_ORDER, SSTP_PURCHASE_ORDER.lineItems[0], quantity)]
  );

/** 30,096 per week, the sheet's call-off row for the December weeks. */
const WEEKLY = SSTP_FIGURES.moq;

/** @type {readonly CallOff[]} */
const S5_CALL_OFFS_RAW = [
  callOff('co-s5-1', 'CO-2026-0052', WEEKLY, '2026-12-10', `${PACK_WEEK}T02:00:00.000Z`),
  callOff('co-s5-2', 'CO-2026-0053', WEEKLY, '2026-12-17', `${PACK_WEEK}T02:05:00.000Z`),
  callOff('co-s5-3', 'CO-2026-0054', WEEKLY, '2026-12-24', `${PACK_WEEK}T02:10:00.000Z`)
];

/**
 * @param {string} asnNumber
 * @param {CallOff} callOffRow
 * @param {ASN['status']} status
 * @param {string} shipDate
 * @param {string} eta
 * @param {string} lot
 * @returns {ASN}
 */
const asn = (asnNumber, callOffRow, status, shipDate, eta, lot) => ({
  asnNumber,
  supplierId: SSTP.supplierId,
  poReference: SSTP_PURCHASE_ORDER.poNumber,
  sequence: asnNumber.slice(-2),
  externalId: `SJ-${asnNumber}`,
  callOffId: callOffRow.id,
  callOffFinal: true,
  status,
  carrier: 'Own truck (scenario sample)',
  trackingNumber: `TRK-${asnNumber.slice(-5)}`,
  shipDate,
  eta,
  details: {
    originCity: 'Bekasi, ID',
    destinationWarehouse: 'Paragon Plant J6',
    totalCartons: Math.ceil(callOffRow.quantity / SSTP_FIGURES.koli),
    grossWeightKg: Math.round(callOffRow.quantity * 0.03),
    temperatureRequirement: 'Ambient'
  },
  lineItems: [
    {
      materialCode: SSTP.materialCode,
      description: SSTP.label,
      orderedQty: callOffRow.quantity,
      shippedQty: callOffRow.quantity,
      lotNumber: lot,
      uom: SSTP.uom
    }
  ]
});

/** The first call-off delivered, the second in transit, the third still to ship. */
const S5_ASNS_RAW = [
  asn('ASN-2026-01920', S5_CALL_OFFS_RAW[0], 'Delivered', '2026-12-08', '2026-12-10', 'SSTP-2612A'),
  asn('ASN-2026-01921', S5_CALL_OFFS_RAW[1], 'In Transit', '2026-12-15', '2026-12-17', 'SSTP-2612B')
];

/** @type {readonly ASN[]} */
export const SCENARIO_S5_ASNS = Object.freeze(S5_ASNS_RAW);

/**
 * BL-463b — the two call-offs with an ASN carry its batch data; the third
 * (still to ship) has none, so the batch step can be tried on it.
 * @type {readonly CallOff[]}
 */
export const SCENARIO_S5_CALL_OFFS = Object.freeze(
  S5_CALL_OFFS_RAW.map((c) => {
    const asnRow = S5_ASNS_RAW.find((a) => a.callOffId === c.id);
    return asnRow
      ? withShippedBatchData(c, asnRow, {
          manufacturingDate: '2026-11-25',
          expiryDate: '2027-11-30'
        })
      : c;
  })
);

/** The receipt of the first December call-off, posted and accepted in full. */
/** @type {readonly GoodsReceipt[]} */
export const SCENARIO_S5_GOODS_RECEIPTS = Object.freeze([
  {
    id: 'gr-s5-1',
    grNumber: 'GR-2026-1920',
    asnId: SCENARIO_S5_ASNS[0].asnNumber,
    asnNumber: SCENARIO_S5_ASNS[0].asnNumber,
    poNumber: SSTP_PURCHASE_ORDER.poNumber,
    supplierId: SSTP.supplierId,
    supplierName: SSTP.supplierName,
    receivedDate: '2026-12-10',
    receivedBy: 'Warehouse Supervisor',
    status: 'Posted to SAP',
    inspectionResults: [
      {
        materialCode: SSTP.materialCode,
        description: SSTP.label,
        qtyExpected: WEEKLY,
        qtyReceived: WEEKLY,
        qtyAccepted: WEEKLY,
        qtyRejected: 0,
        visualCheck: 'Pass',
        packagingCheck: 'Pass'
      }
    ],
    disposition: 'Accept',
    sapMaterialDoc: 'MAT-DOC-5019200',
    notes: 'Scenario S5 sample: the first December call-off received in full.'
  }
]);

/** The Expeditor's acknowledgment of the delivered inbound. */
/** @type {readonly InboundAcknowledgment[]} */
export const SCENARIO_S5_INBOUND_ACKS = Object.freeze([
  {
    asnNumber: SCENARIO_S5_ASNS[0].asnNumber,
    supplierId: SSTP.supplierId,
    acknowledgedBy: NO_PERSON,
    seatRoles: Object.freeze(['expeditor']),
    acknowledgedAt: '2026-12-10T02:00:00.000Z'
  }
]);
