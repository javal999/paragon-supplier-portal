/** @import React from 'react' */
/** @import { CallOffCommandVars } from '@services/query/commandHooks' */
/** @import { useVerbAvailability } from '@hooks/useVerbAvailability' */
/** @import { CallOffView, ReleaseCheck } from '@services/transitions/callOffRules' */
/** @import { CallOffForm, FormRefusals } from '../utils' */
/** @import { CallOffLine } from '@services/data/types' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { formatDate, formatIDR } from '@lib/format';
import { callOffLines } from '@services/transitions/callOffLines';
import { inputClass, labelClass, qty } from '../../callOffs/callOffDisplay';
import DraftFields from './DraftFields';
import ExceedsNotice from './ExceedsNotice';

/**
 * @typedef {object} DraftSectionProps
 * @property {CallOffView['callOff']} c The draft.
 * @property {CallOffForm} form The page's call-off form.
 * @property {(f: CallOffForm) => void} setForm
 * @property {boolean} busy A call-off command is in flight.
 * @property {boolean} planHeld Whether the seat holds `calloff:plan`; otherwise the handoff notice shows.
 * @property {ReturnType<typeof useVerbAvailability>} planAvailability
 * @property {string} today
 * @property {(vars: CallOffCommandVars, success: string, close?: boolean) => Promise<boolean>} run
 * @property {string} reason The typed reason, trimmed; dismiss and save need one.
 * @property {{ quantity?: number; needDate?: string; lines?: { poId: string; poLineId: string; quantity: number }[] }} edits What the form changes on the draft.
 * @property {FormRefusals} refusals BL-457 — why a field cannot be saved; any one holds the save.
 * @property {readonly { line: CallOffLine; poNumber: string; check: ReleaseCheck }[]} draftChecks BL-461b — each line against what remains on its PO line.
 * @property {boolean} draftBlocked BL-461b — any line exceeds what remains on release.
 * @property {(line: CallOffLine) => readonly { poId: string; poLineId: string; poNumber: string; materialCode: string }[]} lineOptionFor BL-461b — the open PO lines a line may move to.
 * @property {readonly CallOffView['callOff'][]} otherDrafts BL-461b — other drafts of the same supplier to combine into this one.
 * @property {boolean} withheld X-03 — the draft's release is withheld (engine data not live).
 */

/**
 * A draft's actions: edit (with reason), release (checked against what remains
 * on its own PO lines, withheld with the reason (X-03), or held while the form
 * has unsaved changes (BL-458)) and dismiss (with reason). BL-461b adds the
 * draft's PO line choices and combines drafts of the same supplier (AC-6).
 * @type {React.FC<DraftSectionProps>}
 */
const DraftSection = ({
  c,
  form,
  setForm,
  busy,
  planHeld,
  planAvailability,
  today,
  run,
  reason,
  edits,
  refusals,
  draftChecks,
  draftBlocked,
  lineOptionFor,
  otherDrafts,
  withheld
}) => {
  const { t } = useTranslation();
  const [combineIds, setCombineIds] = useState(/** @type {string[]} */ ([]));
  // BL-458 — a release sends the draft as it is saved. It used to send the old
  // quantity or date while the form showed the typed one.
  const unsaved = Object.keys(edits).length > 0 || form.type !== c.type;
  const lines = callOffLines(c);
  const single = lines.length === 1;
  const toggleCombine = (/** @type {string} */ id) =>
    setCombineIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  return (
    <section className="space-y-3" data-testid="calloff-draft-actions">
      <h3 className="text-label text-text-tertiary uppercase">{t('co.draft.title')}</h3>
      {planHeld ? (
        <>
          <DraftFields
            form={form}
            setForm={setForm}
            uom={c.uom}
            today={today}
            refusals={refusals}
            withType
          />
          {/* BL-461b — the planner can move a draft line to another open PO line
              of the same supplier and material, with a reason. */}
          <div className="space-y-2" data-testid="calloff-draft-lines">
            {lines.map((line, i) => {
              const choice = form.lines?.[i] ?? { poId: line.poId, poLineId: line.poLineId };
              const options = lineOptionFor(line);
              const value = `${choice.poId}|${choice.poLineId}`;
              return (
                <div key={`${line.poId}|${line.poLineId}`}>
                  <label htmlFor={`co-draft-line-${i}`} className={labelClass}>
                    {t('co.draft.lineFor', { n: i + 1 })}
                  </label>
                  <select
                    id={`co-draft-line-${i}`}
                    data-testid={`calloff-draft-line-${i}`}
                    className={inputClass}
                    value={value}
                    onChange={(e) => {
                      const [poId, poLineId] = e.target.value.split('|');
                      const next = lines.map((l, idx) => {
                        const cur = form.lines?.[idx] ?? { poId: l.poId, poLineId: l.poLineId };
                        return idx === i ? { poId, poLineId } : cur;
                      });
                      setForm({ ...form, lines: next });
                    }}
                  >
                    {options.map((o) => (
                      <option key={`${o.poId}|${o.poLineId}`} value={`${o.poId}|${o.poLineId}`}>
                        {t('co.draft.lineOption', {
                          poNumber: o.poNumber,
                          materialCode: o.materialCode
                        })}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
          {/* BL-49 — releasing this draft is checked against what remains on
              its own lines, and refused with the figures when it does not fit. */}
          {draftChecks.map(({ line, poNumber, check }, i) => {
            const remaining = check.remaining;
            const text =
              remaining.remainingQty === null
                ? t('co.new.remainingValue', {
                    value: formatIDR(remaining.remainingValue)
                  })
                : t('co.new.remaining', {
                    quantity: qty(remaining.remainingQty),
                    uom: c.uom,
                    value: formatIDR(remaining.remainingValue)
                  });
            return single ? (
              <div key={line.poLineId} className="space-y-1">
                <p className="text-xs text-text-secondary" data-testid="calloff-draft-remaining">
                  {text}
                </p>
                <ExceedsNotice check={check} uom={c.uom} testId="calloff-draft-exceeds-remaining" />
              </div>
            ) : (
              <div key={`${line.poId}|${line.poLineId}`} className="space-y-1">
                <p
                  className="text-xs text-text-secondary"
                  data-testid={`calloff-draft-remaining-${i}`}
                >
                  <Data>{poNumber}</Data> · {text}
                </p>
                <ExceedsNotice
                  check={check}
                  uom={c.uom}
                  testId={`calloff-draft-exceeds-remaining-${i}`}
                />
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2 justify-end">
            <Button
              variant="secondary"
              disabled={busy || reason === ''}
              onClick={() =>
                void run({ verb: 'dismiss', id: c.id, reason }, t('co.toast.dismissed'))
              }
            >
              {t('co.draft.dismiss')}
            </Button>
            <Button
              variant="secondary"
              disabled={
                busy ||
                reason === '' ||
                !unsaved ||
                refusals.quantity !== null ||
                refusals.needDate !== null
              }
              onClick={() =>
                void run(
                  {
                    verb: 'editDraft',
                    id: c.id,
                    reason,
                    ...edits,
                    ...(form.type !== c.type ? { type: form.type } : {})
                  },
                  t('co.toast.draftSaved'),
                  false
                )
              }
            >
              {t('co.draft.save')}
            </Button>
            {/* X-03 — the release is withheld and says why, rather than acting
                    and being refused. Edit and dismiss above stay available. */}
            {withheld ? (
              <p
                role="note"
                className="basis-full text-xs text-text-secondary text-right"
                data-testid="calloff-draft-release-withheld"
              >
                {t('co.draft.releaseWithheld')}
              </p>
            ) : (
              <>
                <Button
                  variant="outline"
                  disabled={busy || unsaved || draftBlocked}
                  aria-describedby={unsaved ? 'co-draft-unsaved' : undefined}
                  onClick={() =>
                    void run({ verb: 'releaseDraft', id: c.id }, t('co.toast.released'))
                  }
                >
                  {t('co.draft.release')}
                </Button>
                {unsaved ? (
                  <p
                    id="co-draft-unsaved"
                    role="note"
                    className="basis-full text-xs text-text-secondary text-right"
                    data-testid="calloff-draft-unsaved"
                  >
                    {t('co.draft.unsaved')}
                  </p>
                ) : null}
              </>
            )}
          </div>
          {/* BL-461b (CLO-2 BR-07; AC-6) — combine drafts of one supplier into
              this one; the need date becomes the earliest. */}
          <section
            className="border-t border-border-subtle pt-3 space-y-2"
            data-testid="calloff-combine"
          >
            <h4 className="text-label text-text-tertiary uppercase">
              {t('co.draft.combine.title')}
            </h4>
            {otherDrafts.length === 0 ? (
              <p className="text-xs text-text-tertiary">{t('co.draft.combine.none')}</p>
            ) : (
              <>
                <p className="text-xs text-text-secondary">
                  {t('co.draft.combine.hint', { supplier: c.supplierName })}
                </p>
                <ul className="space-y-1">
                  {otherDrafts.map((d) => (
                    <li key={d.id}>
                      <label className="flex items-center gap-2 text-sm text-text-primary">
                        <input
                          type="checkbox"
                          data-testid={`calloff-combine-${d.id}`}
                          checked={combineIds.includes(d.id)}
                          onChange={() => toggleCombine(d.id)}
                        />
                        {t('co.draft.combine.option', {
                          number: d.callOffNumber,
                          material: d.materialCode,
                          quantity: qty(d.quantity),
                          uom: d.uom,
                          date: formatDate(d.needDate)
                        })}
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="flex justify-end">
                  <Button
                    variant="secondary"
                    data-testid="calloff-combine-submit"
                    disabled={busy || combineIds.length === 0}
                    onClick={() =>
                      void run(
                        { verb: 'combineDrafts', id: c.id, draftIds: combineIds },
                        t('co.toast.combined')
                      )
                    }
                  >
                    {t('co.draft.combine.action')}
                  </Button>
                </div>
              </>
            )}
          </section>
        </>
      ) : (
        <HandoffNotice availability={planAvailability} testId="handoff-calloff-draft" />
      )}
    </section>
  );
};

export default DraftSection;
