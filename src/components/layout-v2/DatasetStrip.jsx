/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import { formatDate } from '@lib/format';
import { Q1_WEEK, Q1_WEEK_COUNT, datasetHref, q1Monday } from '@lib/datasetMode';

/**
 * The bar under the top bar while the Q1 2027 data set is open: which week the
 * portal stands on, and the way to another week or back to the normal data.
 * Each choice reloads the page, because the clock and the data are fixed at load.
 * @param {{ week?: number | null; onOpen?: (href: string) => void }} props
 * @returns {React.ReactNode}
 */
const DatasetStrip = ({ week = Q1_WEEK, onOpen = (href) => window.location.assign(href) }) => {
  const { t } = useTranslation();
  if (week === null) return null;
  return (
    <div
      data-testid="dataset-strip"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-bg-surface px-4 py-1.5 text-xs text-text-secondary sm:px-6"
    >
      <span className="font-semibold">{t('hub.dataset.title')}</span>
      <label className="flex items-center gap-2">
        {t('hub.dataset.week')}
        <select
          value={week}
          onChange={(e) => onOpen(datasetHref(Number(e.target.value), window.location))}
          className="rounded border border-border bg-bg-surface px-2 py-1 font-mono text-data-navy"
        >
          {Array.from({ length: Q1_WEEK_COUNT }, (_, i) => i + 1).map((w) => (
            <option key={w} value={w}>
              {`W${String(w).padStart(2, '0')} · ${formatDate(q1Monday(w))}`}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => onOpen(datasetHref(null, window.location))}
        className="text-action hover:underline"
      >
        {t('hub.dataset.leave')}
      </button>
    </div>
  );
};

export default DatasetStrip;
