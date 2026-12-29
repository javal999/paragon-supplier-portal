/** @import React from 'react' */
/** @import { RollingDaFigure } from '@services/transitions/demandAnticipationRules' */
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import Data from '@components/ui-v2/Data';
import { emptyIncomingParts } from '@services/transitions/callOffRules';
import { qty } from '../../callOffs/callOffDisplay';

/**
 * @typedef {object} NewPoSuggestionProps
 * @property {number} missing The quantity the open POs do not cover.
 * @property {string} supplierId
 * @property {string} materialCode
 * @property {string} uom
 * @property {RollingDaFigure | null} plan The Demand anticipation figure in
 *   force (`plan`); null when the hub has no ROP Order for the pair.
 */

/**
 * BL-461b (CLO-2 BR-04, CLO-7 BR-03; AC-11, AC-12, AC-14) — the two figures the
 * new call-off form shows when the open POs do not cover the quantity: what is
 * missing, then the new PO quantity from ROP Order with its parts, the four
 * stages of the call-offs on their way, and the link to Demand anticipation.
 * Reads `plan.pr` — the figure the Demand anticipation page shows; computes
 * nothing again. Creates no PO and no PR.
 * @type {React.FC<NewPoSuggestionProps>}
 */
const NewPoSuggestion = ({ missing, supplierId, materialCode, uom, plan }) => {
  const { t } = useTranslation();
  if (!(missing > 0)) return null;
  /** @type {readonly ('notConfirmed' | 'confirmedNotSent' | 'sent' | 'waitingQc')[]} */
  const stageKeys = ['notConfirmed', 'confirmedNotSent', 'sent', 'waitingQc'];
  const daHref = `/buyer/demand-anticipation?supplier=${encodeURIComponent(supplierId)}&material=${encodeURIComponent(materialCode)}`;
  /** @param {number | null | undefined} value */
  const n = (value) => qty(value ?? 0);
  return (
    <div
      className="mt-2 space-y-1 text-sm text-text-primary"
      data-testid="calloff-new-po-suggestion"
    >
      <p role="status" className="text-warning-hover" data-testid="calloff-new-not-covered">
        {t('co.new.notCovered', { quantity: qty(missing) })}
      </p>
      {plan === null ? (
        <p className="text-text-secondary" data-testid="calloff-new-no-rop">
          {t('co.new.noRopOrder')}
        </p>
      ) : (
        <div className="space-y-1">
          {plan.pr > 0 ? (
            <p className="font-semibold" data-testid="calloff-new-po-qty">
              {t('co.new.newPoNeeded', { quantity: qty(plan.pr) })}
            </p>
          ) : (
            <p className="font-semibold" data-testid="calloff-new-no-po-needed">
              {t('co.new.noNewPoNeeded')}
            </p>
          )}
          {(() => {
            const processKnown = !plan.flags.includes('PROCESS_ORDER_NOT_AVAILABLE');
            const osprKnown = !plan.flags.includes('OSPR_NOT_AVAILABLE');
            const buffers = (plan.protectionBuffer ?? 0) + (plan.strategicBuffer ?? 0);
            const parts = plan.incomingParts ?? emptyIncomingParts();
            return (
              <>
                <p className="text-xs text-text-secondary" data-testid="calloff-new-po-formula">
                  {t('co.new.poFormula', {
                    rop: n(plan.ropOrder),
                    process: processKnown ? n(plan.processOrder) : t('co.new.notAvailable'),
                    soh: n(plan.soh),
                    ospo: n(plan.ospo),
                    incoming: n(plan.incoming),
                    ospr: osprKnown ? n(plan.ospr) : t('co.new.notAvailable')
                  })}
                </p>
                <dl className="grid grid-cols-1 gap-y-0.5 text-xs">
                  <dd data-testid="calloff-new-part-rop">
                    {t('co.new.part.rop', { quantity: n(plan.ropOrder) })}
                  </dd>
                  <dd data-testid="calloff-new-part-cycle">
                    {t('co.new.part.cycle', {
                      weeks: plan.leadTimeWeeks,
                      quantity: n(plan.cycleStock)
                    })}
                  </dd>
                  <dd data-testid="calloff-new-part-safety">
                    {t('co.new.part.safety', { quantity: n(plan.safetyOrder) })}
                  </dd>
                  <dd data-testid="calloff-new-part-buffers">
                    {t('co.new.part.buffers', { quantity: n(buffers) })}
                  </dd>
                  <dd data-testid="calloff-new-part-process">
                    {t('co.new.part.process', {
                      quantity: processKnown ? n(plan.processOrder) : t('co.new.notAvailable')
                    })}
                  </dd>
                  <dd data-testid="calloff-new-part-soh">
                    {t('co.new.part.soh', { quantity: n(plan.soh) })}
                  </dd>
                  <dd data-testid="calloff-new-part-ospo">
                    {t('co.new.part.ospo', { quantity: n(plan.ospo) })}
                  </dd>
                  <dd data-testid="calloff-new-part-incoming">
                    {t('co.new.part.incoming', { quantity: n(plan.incoming) })}
                    <ul className="ml-3 text-text-tertiary">
                      {stageKeys.map((stage) => (
                        <li key={stage} data-testid={`calloff-new-stage-${stage}`}>
                          {t(`co.new.stage.${stage}`)} <Data>{qty(parts.stages[stage].qty)}</Data>
                        </li>
                      ))}
                    </ul>
                  </dd>
                  <dd data-testid="calloff-new-part-ospr">
                    {t('co.new.part.ospr', {
                      quantity: osprKnown ? n(plan.ospr) : t('co.new.notAvailable')
                    })}
                  </dd>
                </dl>
                {processKnown ? (
                  <p
                    className="text-xs text-text-secondary"
                    data-testid="calloff-new-cycle-next-week"
                  >
                    {t('co.new.cycleNextWeek')}
                  </p>
                ) : null}
              </>
            );
          })()}
          <Link
            to={daHref}
            data-testid="calloff-new-po-link"
            className="inline-block text-xs text-action-hover hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-action rounded"
          >
            {t('co.new.openDa')}
          </Link>
          <span className="sr-only">{uom}</span>
        </div>
      )}
    </div>
  );
};

export default NewPoSuggestion;
