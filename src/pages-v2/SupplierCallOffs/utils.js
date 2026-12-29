/** @import { CallOff } from '@services/data/types' */
/** @import { CallOffDeliveryView } from '@services/transitions/callOffRules' */
import { DECLARED_PRESENT } from '@services/data/fixturePresent';
import { callOffShipment } from '@services/transitions/shipmentNotice';

/**
 * BL-462a — whether "Mark as shipped" is offered for a delivery: it has no ASN
 * yet, or PTI waits for the rest and no draft for that rest is open.
 * @param {Pick<CallOffDeliveryView, 'state' | 'asns'>} d
 * @returns {boolean}
 */
export const isMarkable = (d) =>
  d.state === 'awaitingAsn' ||
  (d.state === 'waitingRest' && !d.asns.some((a) => a.status === 'Draft'));

/**
 * BL-462a — the values the mark step opens with for one delivery: its date and
 * what it still has to ship (the whole delivery, or the rest PTI waits for).
 * @param {CallOff} callOff
 * @param {Pick<CallOffDeliveryView, 'id' | 'remainingQty'> | undefined} d
 * @returns {{ quantity: number; expectedArrival: string }}
 */
export function markDefaults(callOff, d) {
  const { quantity, expectedArrival } = callOffShipment(callOff, DECLARED_PRESENT, d?.id);
  return { quantity: d && d.remainingQty > 0 ? d.remainingQty : quantity, expectedArrival };
}
