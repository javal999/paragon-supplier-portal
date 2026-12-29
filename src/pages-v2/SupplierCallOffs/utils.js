/** @import { CallOff } from '@services/data/types' */
/** @import { CallOffDeliveryView } from '@services/transitions/callOffRules' */
import { DECLARED_PRESENT } from '@services/data/fixturePresent';
import { callOffShipment } from '@services/transitions/shipmentNotice';
import { batchQty, openBatches } from '@services/transitions/callOffBatches';

/**
 * BL-462a / BL-463b — whether "Mark as shipped" is offered for a delivery: it
 * has its batch data saved ("Ready to ship") and no ASN yet. A delivery still
 * waiting for batch data (or for the rest after a short shipment) asks for
 * batch data first.
 * @param {Pick<CallOffDeliveryView, 'state' | 'asns'>} d
 * @returns {boolean}
 */
export const isMarkable = (d) => d.state === 'readyToShip';

/**
 * BL-462a — the values the mark step opens with for one delivery: its date and
 * what it still has to ship (the whole delivery, or the rest PTI waits for).
 * BL-463b — the quantity is the quantity of the batches (which may be lower
 * than the delivery, when fewer goods are ready); the delivery's remaining
 * quantity is the fallback.
 * @param {CallOff} callOff
 * @param {Pick<CallOffDeliveryView, 'id' | 'remainingQty'> | undefined} d
 * @returns {{ quantity: number; expectedArrival: string }}
 */
export function markDefaults(callOff, d) {
  const { quantity, expectedArrival } = callOffShipment(callOff, DECLARED_PRESENT, d?.id);
  const batched = d ? batchQty(openBatches(callOff, d.id)) : 0;
  return {
    quantity: batched > 0 ? batched : d && d.remainingQty > 0 ? d.remainingQty : quantity,
    expectedArrival
  };
}
