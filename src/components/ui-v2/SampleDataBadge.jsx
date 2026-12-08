/** @import * as React from 'react' */
import { useTranslation } from 'react-i18next';
import { isWorkKept } from '@lib/utMode';
// The one plain marker for data that is not live (SC-04). Business users see
// "Sample data"; the detail of which feed is missing stays out of the screen.
// The hint says changes are kept on reload ONLY in a supplier user-test load
// that saves them (`isWorkKept`); everywhere else a reload resets.
/**
 * @param {{ className?: string; }} props
 * @returns {React.ReactNode}
 */
const SampleDataBadge = ({ className = '' }) => {
  const { t } = useTranslation();
  const hint = isWorkKept() ? t('hub.sample.hintKept') : t('hub.sample.hint');
  return (
    <span
      title={hint}
      data-testid="sample-data-badge"
      className={`inline-flex items-center gap-1.5 text-label font-semibold uppercase tracking-wider text-warning-hover ${className}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full border border-warning" />
      {t('hub.sample.label')}
    </span>
  );
};
export default SampleDataBadge;
