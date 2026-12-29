/** @import { CallOffConfirmationKind } from '@services/data/types' */

// Module-scope constants of the supplier call-offs page, moved out of
// `SupplierCallOffs.jsx` by the Phase 5 page split (no behaviour change).

/** @typedef {CallOffConfirmationKind | 'reject'} Answer */
// i18n-defer: answer identifiers, not copy — each renders through t(`co.respond.option.<id>`)
/** @type {readonly Answer[]} */
export const ANSWERS = ['confirm', 'newDate', 'changes', 'partial', 'reject'];

/**
 * The empty response-and-dispatch form: the answer being typed in the respond
 * form and the dispatch notice fields. A panel starts from it on open and after
 * every accepted command, with the dispatch fields read from the call-off (BL-467).
 */
export const EMPTY = {
  answer: /** @type {Answer} */ ('confirm'),
  date: '',
  quantity: '',
  // BL-462a — a split answer names 1 or more deliveries; the form starts with
  // two rows and can add more.
  deliveries: [
    { qty: '', date: '' },
    { qty: '', date: '' }
  ],
  comment: '',
  reason: '',
  shippedDate: '',
  expectedArrival: '',
  dispatchQty: '',
  deliveryId: '',
  asnNumber: ''
};
