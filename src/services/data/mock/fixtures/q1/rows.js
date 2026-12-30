// ────────────────────────────────────────────────────────────────────────────
// Q1 2027 DATA SET — the store rows of one Monday, cut from the timeline.
//
// The cut is Monday 19:00 WIB of the chosen week (the hub clock's own hour):
//   · a week before it is finished: delivered, received, invoiced;
//   · its own week is under way: call-offs answered, and the ASN of a delivery
//     that has left the supplier is in transit;
//   · the call-offs of the week after were released this morning and still
//     wait for the supplier.
// Every row is built from one timeline entry, so nothing can disagree with it.
// ────────────────────────────────────────────────────────────────────────────

/** @import { ASN, CallOff, InboundAcknowledgment, Invoice, PlanningGroupEvent, PurchaseOrder } from '../../../types' */
/** @import { CallOffLineSource } from '../../../../transitions/callOffLines' */
/** @import { GoodsReceipt } from '@data/mockGoodsReceipts' */
/** @import { Shipment } from '@data/mockShipments' */
/** @import { Q1CallOff, Q1Part, Q1Po, Q1Track } from './timeline' */
import { NO_PERSON } from '@context/noPerson';
import { Q1_WEEK, q1Monday } from '@lib/datasetMode';
import { callOffLineOf, withCallOffLines } from '../../../../transitions/callOffLines';
import { ChannelType, POStatus } from '../../../types';
import { withShippedBatchData } from '../shippedBatchData';
import { CLOSED_WEEKS, q1ByPair, q1PlanningGroupId } from './inputs';
import { ltpA, plusDays, q1Tracks } from './timeline';

const UOM = /** @type {const} */ ('PCS');
const HORIZON_WEEKS = 13;

/** @param {string} day @param {number} hourWib */
const at = (day, hourWib) =>
  new Date(Date.parse(`${day}T00:00:00.000Z`) + (hourWib - 7) * 3_600_000).toISOString();

/** Every material × supplier pair of the data set. */
export const q1Pairs = () =>
  q1Tracks().map((t) => ({
    supplierId: t.material.supplierId,
    materialCode: t.material.code
  }));

/**
 * @param {Q1Track} track @param {Q1Po} po
 * @returns {PurchaseOrder}
 */
const poRow = ({ material: m, callOffs }, po) => {
  const done = po.orderWeek < 0;
  const due = done ? callOffs[0].needDate : '2027-06-30';
  return {
    id: po.id,
    poNumber: po.poNumber,
    // BL-475 — delivered through call-offs, also before its first call-off.
    documentType: 'mrp',
    sourceOfSupply: 'Outline Agreement (Q1 2027 sample)',
    supplierId: m.supplierId,
    supplierName: m.supplierName,
    status: done ? POStatus.DELIVERED : POStatus.CONFIRMED,
    channel: ChannelType.WEB,
    currency: 'IDR',
    totalValue: po.quantity * m.unitPrice,
    orderDate: po.orderDate,
    requestedDeliveryDate: due,
    confirmedDeliveryDate: due,
    daysOverdue: 0,
    acknowledgmentTimeHours: 5,
    lineItems: [
      {
        id: po.lineId,
        materialCode: m.code,
        description: m.label,
        quantity: po.quantity,
        uom: UOM,
        unitPrice: m.unitPrice,
        confirmedQty: po.quantity
      }
    ]
  };
};

const ANSWER = /** @type {const} */ ({
  newDate: { kind: 'newDate', status: 'Confirmed with New Date' },
  partial: { kind: 'partial', status: 'Partially Confirmed' }
});

/**
 * The day a delivery leaves the supplier: two days before, never before Monday.
 * @param {Q1Part} p
 */
const shipDate = (p) => {
  const early = plusDays(p.date, -2);
  const monday = q1Monday(p.week);
  return early < monday ? monday : early;
};

/**
 * @param {Q1Track} track @param {Q1CallOff} c @param {Q1Part} p @param {number} asOf
 * @returns {ASN}
 */
const asnRow = ({ material: m, pos }, c, p, asOf) => ({
  asnNumber: `ASN-2027-${p.docNumber}`,
  supplierId: m.supplierId,
  poReference: /** @type {Q1Po} */ (pos.find((x) => x.id === c.poId)).poNumber,
  sequence: p.docNumber,
  externalId: `SJ-2027-${p.docNumber}`,
  callOffId: `co-q1-${c.number}`,
  // BL-462a — the delivery of the call-off this ASN is for.
  deliveryId: `d${c.parts.indexOf(p) + 1}`,
  callOffFinal: p === c.parts[c.parts.length - 1],
  status: p.week < asOf ? 'Delivered' : 'In Transit',
  carrier: 'Own truck (sample)',
  trackingNumber: `TRK-${p.docNumber}`,
  shipDate: shipDate(p),
  eta: p.date,
  details: {
    originCity: m.originCity,
    destinationWarehouse: 'Paragon Plant J6',
    totalCartons: Math.ceil(p.shipped / m.koli),
    grossWeightKg: Math.round(p.shipped * 0.03),
    temperatureRequirement: 'Ambient'
  },
  lineItems: [
    {
      materialCode: m.code,
      description: m.label,
      orderedQty: p.confirmed,
      shippedQty: p.shipped,
      lotNumber: `LOT-${p.docNumber}`,
      uom: UOM
    }
  ]
});

/**
 * @param {Q1Track} track @param {Q1CallOff} c @param {number} asOf
 * @returns {CallOff}
 */
function callOffRow(track, c, asOf) {
  const { material: m, pos } = track;
  const po = /** @type {Q1Po} */ (pos.find((p) => p.id === c.poId));
  const released = q1Monday(c.releaseWeek);
  const answer =
    c.exception === 'newDate' || c.exception === 'partial' ? ANSWER[c.exception] : null;
  /** @type {Omit<CallOff, keyof CallOffLineSource>} */
  const fields = {
    id: `co-q1-${c.number}`,
    callOffNumber: `CO-2027-${String(c.number).padStart(4, '0')}`,
    supplierId: m.supplierId,
    supplierName: m.supplierName,
    description: m.label,
    uom: UOM,
    unitPrice: m.unitPrice,
    currency: 'IDR',
    needDate: c.needDate,
    type: 'forecast',
    releasedAt: at(released, 9),
    ...(c.releaseWeek === asOf
      ? { status: 'Awaiting Confirmation' }
      : {
          status: answer?.status ?? 'Confirmed',
          confirmation: {
            kind: answer?.kind ?? 'confirm',
            deliveries: c.parts.map((p) => ({ quantity: p.confirmed, date: p.date })),
            confirmedAt: at(plusDays(released, 1), 11),
            ...(answer
              ? {
                  comment: c.comment,
                  approval: 'approved',
                  reviewedAt: at(plusDays(released, 2), 10)
                }
              : { approval: 'auto' })
          }
        }),
    dispatches: [],
    notes: []
  };
  /** @type {CallOff} */
  const row = withCallOffLines(fields, [
    callOffLineOf(po, { id: po.lineId, materialCode: m.code }, c.quantity)
  ]);
  if (c.releaseWeek === asOf) return row;
  // BL-463b — each delivery that has left keeps the batch data of its ASN.
  // [Assumed] made 14 days before it left, one year of shelf life.
  const monday = q1Monday(asOf);
  const batches = c.parts
    .filter((p) => shipDate(p) <= monday)
    .flatMap((p) => {
      const made = plusDays(shipDate(p), -14);
      const dates = { manufacturingDate: made, expiryDate: plusDays(made, 365) };
      return withShippedBatchData(row, asnRow(track, c, p, asOf), dates).batches ?? [];
    });
  return batches.length > 0 ? { ...row, batches } : row;
}

/**
 * PTI's shipment row of one ASN: the same numbers, dates and quantity.
 * @param {Q1Track} track @param {Q1CallOff} c @param {Q1Part} p @param {number} asOf
 * @returns {Shipment}
 */
function shipmentRow(track, c, p, asOf) {
  const asn = asnRow(track, c, p, asOf);
  const done = p.week < asOf;
  return {
    id: `shp-q1-${p.docNumber}`,
    asnNumber: asn.asnNumber,
    poId: c.poId,
    poNumber: asn.poReference,
    supplierId: asn.supplierId,
    supplierName: track.material.supplierName,
    status: done ? 'Delivered' : 'In Transit',
    carrier: 'Own truck (sample)',
    trackingNumber: `TRK-${p.docNumber}`,
    mode: 'Road',
    origin: track.material.originCity,
    destination: 'Paragon Plant J6',
    shipDate: shipDate(p),
    estimatedArrival: p.date,
    ...(done ? { actualArrival: p.date } : {}),
    packageCount: Math.ceil(p.shipped / track.material.koli),
    totalWeight: Math.round(p.shipped * 0.03),
    lineItems: [
      {
        materialCode: track.material.code,
        description: track.material.label,
        qty: p.shipped,
        uom: UOM
      }
    ]
  };
}

/**
 * @param {Q1Track} track @param {Q1CallOff} c @param {Q1Part} p
 * @returns {GoodsReceipt}
 */
const receiptRow = ({ material: m, pos }, c, p) => ({
  id: `gr-q1-${p.docNumber}`,
  grNumber: `GR-2027-${p.docNumber}`,
  asnId: `ASN-2027-${p.docNumber}`,
  asnNumber: `ASN-2027-${p.docNumber}`,
  poNumber: /** @type {Q1Po} */ (pos.find((x) => x.id === c.poId)).poNumber,
  supplierId: m.supplierId,
  supplierName: m.supplierName,
  receivedDate: p.date,
  receivedBy: 'Warehouse Supervisor',
  status: 'Posted to SAP',
  inspectionResults: [
    {
      materialCode: m.code,
      description: m.label,
      qtyExpected: p.shipped,
      qtyReceived: p.shipped,
      qtyAccepted: p.accepted,
      qtyRejected: p.rejected,
      ...(p.rejected > 0 ? { rejectionReason: c.comment } : {}),
      visualCheck: 'Pass',
      packagingCheck: p.rejected > 0 ? 'Fail' : 'Pass'
    }
  ],
  disposition: 'Accept',
  sapMaterialDoc: `MAT-DOC-27${p.docNumber}`,
  notes: `Q1 2027 sample: receipt of call-off CO-2027-${String(c.number).padStart(4, '0')}.`
});

/**
 * One invoice per receipt, for the accepted quantity. Paid after four weeks.
 * @param {Q1Track} track @param {Q1CallOff} c @param {Q1Part} p @param {number} asOf
 * @returns {Invoice}
 */
function invoiceRow({ material: m, pos }, c, p, asOf) {
  const po = /** @type {Q1Po} */ (pos.find((x) => x.id === c.poId));
  const age = asOf - p.week;
  const paid = age > 4;
  return {
    id: `inv-q1-${p.docNumber}`,
    invoiceNumber: `INV-2027-${p.docNumber}`,
    supplierId: m.supplierId,
    supplierName: m.supplierName,
    poNumber: po.poNumber,
    poId: po.id,
    amount: p.accepted * m.unitPrice,
    currency: 'IDR',
    status: paid ? 'Payment Released' : age > 1 ? 'Approved' : 'Submitted',
    matchStatus: 'Matched',
    submittedDate: p.date,
    invoiceDate: p.date,
    dueDate: plusDays(p.date, 30),
    paymentDate: paid ? plusDays(p.date, 28) : null,
    paymentRef: paid ? `PAY-2027-${p.docNumber}` : null,
    sapFiDoc: age > 1 ? `FI-27${p.docNumber}` : null,
    sapGrDoc: `MAT-DOC-27${p.docNumber}`,
    bankAccount: 'Sample bank account',
    channel: 'Web',
    approver: 'Finance Controller',
    paymentTerms: 'Net 30',
    buyerContact: 'Finance Controller',
    remittanceNote: null,
    lines: [
      {
        receiptId: `gr-q1-${p.docNumber}`,
        grNumber: `GR-2027-${p.docNumber}`,
        materialCode: m.code,
        description: m.label,
        quantity: p.accepted,
        uom: UOM,
        unitPrice: m.unitPrice
      }
    ]
  };
}

/**
 * Every row of the data set on the Monday of `asOf`.
 * @param {number} asOf 1 to 12
 */
export function q1Rows(asOf) {
  const tracks = q1Tracks();
  const monday = q1Monday(asOf);
  /**
   * @template T
   * @param {(track: Q1Track, c: Q1CallOff, p: Q1Part) => T} make
   * @param {(p: Q1Part) => boolean} when
   * @returns {T[]}
   */
  const perDelivery = (make, when) =>
    tracks.flatMap((t) =>
      t.callOffs
        .filter((c) => c.releaseWeek < asOf)
        .flatMap((c) => c.parts.filter(when).map((p) => make(t, c, p)))
    );
  const shipped = (/** @type {Q1Part} */ p) => shipDate(p) <= monday;
  const done = (/** @type {Q1Part} */ p) => p.week < asOf;

  /** @type {PlanningGroupEvent[]} */
  const planningGroups = tracks.map(({ material: m }) => ({
    kind: 'created',
    groupId: q1PlanningGroupId(m.code),
    name: m.label,
    sapMaterialGroup: 'MG-20',
    at: at('2026-12-21', 9),
    by: NO_PERSON
  }));

  return {
    purchaseOrders: tracks.flatMap((t) =>
      t.pos.filter((po) => po.orderWeek <= asOf).map((po) => poRow(t, po))
    ),
    callOffs: tracks.flatMap((t) =>
      t.callOffs.filter((c) => c.releaseWeek <= asOf).map((c) => callOffRow(t, c, asOf))
    ),
    asns: perDelivery((t, c, p) => asnRow(t, c, p, asOf), shipped),
    shipments: perDelivery((t, c, p) => shipmentRow(t, c, p, asOf), shipped),
    goodsReceipts: perDelivery(receiptRow, done),
    invoices: perDelivery((t, c, p) => invoiceRow(t, c, p, asOf), done),
    /** @type {InboundAcknowledgment[]} */
    inboundAcks: perDelivery(
      ({ material }, _c, p) => ({
        asnNumber: `ASN-2027-${p.docNumber}`,
        supplierId: material.supplierId,
        acknowledgedBy: NO_PERSON,
        seatRoles: ['expeditor'],
        acknowledgedAt: at(p.date, 9)
      }),
      done
    ),
    planningGroups,
    ptiStock: tracks.map(({ material: m, weeks }) => ({
      materialCode: m.code,
      ptiSoh: weeks[asOf - 1].opening,
      ptiRop: m.ropFisik,
      consignment: false,
      plant: /** @type {const} */ ('J6')
    })),
    /** Mean daily LTP of the next four weeks, per pair. */
    dailyDemand: q1ByPair((m) => {
      const next = ltpA(m, asOf).slice(asOf - 1, asOf + 3);
      return Math.round(next.reduce((a, b) => a + b, 0) / 28);
    }),
    /** One stock update per week up to the as-of week, by the supplier. */
    declarations: tracks.flatMap(({ material: m, weeks }) =>
      weeks.slice(0, asOf).map((w) => ({
        id: `inv-q1-${m.code}-${String(w.week).padStart(2, '0')}`,
        supplierId: m.supplierId,
        materialCode: m.code,
        declaredAt: at(w.monday, 9),
        totalQty: w.fgOpening,
        uom: UOM,
        channel: /** @type {const} */ ('template'),
        provenance: /** @type {const} */ ({
          source: 'SUPPLIER',
          liveness: 'SIMULATED',
          planState: 'committed'
        })
      }))
    ),
    /** One capacity plan per material and week; the Eid week holds 30%. */
    capacity: tracks.flatMap(({ material: m }) =>
      Array.from({ length: asOf }, (_, i) => i + 1).map((week) => ({
        id: `cap-q1-${m.code}-${String(week).padStart(2, '0')}`,
        supplierId: m.supplierId,
        planningGroupId: q1PlanningGroupId(m.code),
        submittedAt: at(plusDays(q1Monday(week), -5), 15),
        weeks: Array.from({ length: HORIZON_WEEKS }, (_, i) => {
          const closed = CLOSED_WEEKS.includes(week + i);
          return {
            week: q1Monday(week + i),
            allocated: closed ? Math.round(m.weeklyCapacity * 0.3) : m.weeklyCapacity,
            ...(closed ? { reason: /** @type {const} */ ('capacity') } : {})
          };
        })
      }))
    ),
    feedstock: tracks.flatMap(({ material: m, weeks }) =>
      weeks.slice(0, asOf).map((w) => ({
        supplierId: m.supplierId,
        materialCode: m.code,
        feedstockQty: w.feedOpening,
        uom: UOM,
        confirmedOn: w.monday,
        recordedAt: at(w.monday, 9),
        recordedBy: NO_PERSON
      }))
    ),
    /** What PTI used: 12 weeks before W01, then each finished week. */
    consumption: tracks.flatMap(({ material: m, weeks }) =>
      [
        ...m.history.map((qty, i) => ({ week: q1Monday(i + 1 - m.history.length), qty })),
        ...weeks.slice(0, asOf - 1).map((w) => ({ week: w.monday, qty: w.used }))
      ].map((r) => ({
        materialCode: m.code,
        week: r.week,
        qty: r.qty,
        unit: UOM,
        source: /** @type {const} */ ('upload'),
        recordedAt: at(plusDays(r.week, 7), 8),
        actor: NO_PERSON
      }))
    )
  };
}

/** The rows of this page load, or null: the portal's normal sample data. */
export const Q1 = Q1_WEEK === null ? null : q1Rows(Q1_WEEK);

/**
 * A material's demand in a forecast period, from the plan in force at `asOf`,
 * a week spread evenly over its 7 days.
 * @param {string} code
 * @param {{ readonly start: string; readonly end: string }} period
 * @param {number} asOf
 * @returns {number}
 */
export function q1Demand(code, period, asOf) {
  const track = q1Tracks().find((t) => t.material.code === code);
  if (!track) return 0;
  let total = 0;
  ltpA(track.material, asOf).forEach((qty, i) => {
    const monday = q1Monday(i + 1);
    for (let d = 0; d < 7; d += 1) {
      const day = plusDays(monday, d);
      if (day >= period.start && day <= period.end) total += qty / 7;
    }
  });
  return total;
}
