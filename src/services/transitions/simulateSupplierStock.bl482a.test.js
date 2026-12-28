// ─────────────────────────────────────────────────────────────────────────────
// BL-482a (CLO-8) — the call-off quantity waiting for an answer.
//
// Free to call off = supplier available − confirmed call-offs not yet shipped.
// Released call-offs still waiting for the supplier's answer are shown beside
// it as waitingForAnswer; they are information and are never subtracted.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
/** @import { CallOff } from '../data/types' */
/** @import { IncomingShipment, InventoryDeclaration, SupplierMaterialRelationship } from '../sdc/types' */
/** @import { SimulationQuery, SimulationWorld, StockSimulation } from './simulateSupplierStock' */
import { isSimulationRefusal, simulateSupplierStock } from './simulateSupplierStock';

const SUP = 'sup-X';
const MAT = 'RM-A';
const MAT2 = 'RM-B';
const SUP2 = 'sup-Y';
const PROV = /** @type {const} */ ({
  source: 'SUPPLIER',
  liveness: 'SIMULATED',
  planState: 'committed'
});

/** @param {Partial<InventoryDeclaration>} [over] @returns {InventoryDeclaration} */
const decl = (over = {}) => ({
  id: 'inv-0100',
  supplierId: SUP,
  materialCode: MAT,
  declaredAt: '2026-08-27T02:00:00.000Z',
  totalQty: 8300,
  uom: 'KG',
  provenance: PROV,
  ...over
});

/**
 * @param {{ id?: string; status?: CallOff['status']; quantity?: number; supplierId?: string; materialCode?: string }} [over]
 * @returns {CallOff}
 */
const callOff = (over = {}) => {
  const status = over.status ?? 'Confirmed';
  const quantity = over.quantity ?? 3000;
  return /** @type {CallOff} */ ({
    id: over.id ?? 'co-1',
    callOffNumber: `CO-${over.id ?? '1'}`,
    poId: 'po-1',
    poNumber: 'PO-1',
    poLineId: 'li-1',
    supplierId: over.supplierId ?? SUP,
    supplierName: '',
    materialCode: over.materialCode ?? MAT,
    description: '',
    uom: 'KG',
    unitPrice: 1,
    currency: 'IDR',
    quantity,
    needDate: '2026-09-10',
    type: 'forecast',
    status,
    ...(status === 'Confirmed'
      ? {
          confirmation: {
            kind: 'confirm',
            deliveries: [{ quantity, date: '2026-09-10' }],
            confirmedAt: '2026-08-30T02:00:00.000Z',
            approval: 'auto'
          }
        }
      : {}),
    dispatches: [],
    notes: []
  });
};

/**
 * @param {readonly CallOff[]} callOffs
 * @returns {SimulationWorld['callOffViews']}
 */
const views = (callOffs) => callOffs.map((c) => ({ callOff: c, delivery: 'notDue' }));

/** @param {Partial<SimulationWorld>} [over] @returns {SimulationWorld} */
const world = (over = {}) => ({
  nowIso: '2026-08-31T12:00:00.000Z',
  declarations: [],
  asns: [],
  shipments: /** @type {readonly IncomingShipment[]} */ ([]),
  callOffViews: [],
  capacitySubmissions: [],
  planningGroupOf: () => null,
  relationships: /** @type {readonly SupplierMaterialRelationship[]} */ ([]),
  ...over
});

/** @param {Partial<SimulationQuery>} [over] @returns {SimulationQuery} */
const q = (over = {}) => ({
  supplierId: SUP,
  materialCode: MAT,
  checkDate: '2026-08-31',
  overrides: [],
  ...over
});

/**
 * @param {SimulationQuery} [query]
 * @param {SimulationWorld} [w]
 * @returns {StockSimulation}
 */
const run = (query = q(), w = world({ declarations: [decl()] })) => {
  const r = simulateSupplierStock(query, w);
  if (isSimulationRefusal(r)) throw new Error(`refused: ${r.refusal}`);
  return r;
};

describe('BL-482a · waiting for an answer in stock simulation', () => {
  it('AC-1 · available 8,300, confirmed not shipped 3,000, one released call-off of 1,000 without an answer: free 5,300 and waiting 1,000', () => {
    const r = run(
      q(),
      world({
        declarations: [decl()],
        callOffViews: views([
          callOff({ id: 'co-confirmed', status: 'Confirmed', quantity: 3000 }),
          callOff({ id: 'co-waiting', status: 'Awaiting Confirmation', quantity: 1000 })
        ])
      })
    );
    expect(r.available).toBe(8300);
    expect(r.calledOffNotShipped).toBe(3000);
    expect(r.freeToCallOff).toBe(5300);
    expect(r.waitingForAnswer).toBe(1000);
    expect(r.weekly[0].freeToCallOff).toBe(5300);
  });

  it('AC-3 · Draft, Dismissed and Rejected call-offs are never in the waiting quantity', () => {
    const r = run(
      q(),
      world({
        declarations: [decl()],
        callOffViews: views([
          callOff({ id: 'co-draft', status: 'Draft', quantity: 100 }),
          callOff({ id: 'co-dismissed', status: 'Dismissed', quantity: 200 }),
          callOff({ id: 'co-rejected', status: 'Rejected', quantity: 300 })
        ])
      })
    );
    expect(r.waitingForAnswer).toBe(0);
    expect(r.calledOffNotShipped).toBe(0);
    expect(r.freeToCallOff).toBe(8300);
  });

  it('AC-4 · two released call-offs of 1,000 and 500 show 1,500 waiting; another material or supplier does not change', () => {
    const r = run(
      q(),
      world({
        declarations: [decl()],
        callOffViews: views([
          callOff({ id: 'co-a', status: 'Awaiting Confirmation', quantity: 1000 }),
          callOff({ id: 'co-b', status: 'Awaiting Confirmation', quantity: 500 }),
          callOff({
            id: 'co-other-mat',
            status: 'Awaiting Confirmation',
            quantity: 700,
            materialCode: MAT2
          }),
          callOff({
            id: 'co-other-sup',
            status: 'Awaiting Confirmation',
            quantity: 900,
            supplierId: SUP2
          })
        ])
      })
    );
    expect(r.waitingForAnswer).toBe(1500);
  });

  it('AC-5 · every existing figure is the same as before', () => {
    const r = run(
      q(),
      world({
        declarations: [decl()],
        callOffViews: views([callOff({ id: 'co-confirmed', status: 'Confirmed', quantity: 3000 })])
      })
    );
    expect(r.available).toBe(8300);
    expect(r.calledOffNotShipped).toBe(3000);
    expect(r.freeToCallOff).toBe(5300);
    expect(r.ptiInbound).toBe(0);
    expect(r.weekly).toHaveLength(13);
    expect(r.weekly[0].available).toBe(8300);
    expect(r.weekly[0].freeToCallOff).toBe(5300);
  });
});
