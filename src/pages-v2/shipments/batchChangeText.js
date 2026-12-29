// ────────────────────────────────────────────────────────────────────────────
// BL-462b (CLO-4 BR-04, task 13B) — how a batch (old or new) reads on screen:
// its batch number and the dates it carries, in the reader's language.
// ────────────────────────────────────────────────────────────────────────────

/** @import { TFunction } from 'i18next' */
/** @import { AsnBatchSnapshot } from '@services/data/types' */
import { formatDate } from '@lib/format';

/**
 * One batch as the screens name it: `LOT-1 (made 01 Aug 2026, expires …)`.
 * @param {TFunction} t
 * @param {AsnBatchSnapshot} b
 * @returns {string}
 */
export const batchLabelText = (t, b) => {
  const parts = [
    ...(b.manufacturingDate
      ? [t('fc.asn.batch.madeOn', { date: formatDate(b.manufacturingDate) })]
      : []),
    ...(b.expiryDate ? [t('fc.asn.batch.expiresOn', { date: formatDate(b.expiryDate) })] : [])
  ];
  return parts.length > 0 ? `${b.batchNumber} (${parts.join(', ')})` : b.batchNumber;
};
