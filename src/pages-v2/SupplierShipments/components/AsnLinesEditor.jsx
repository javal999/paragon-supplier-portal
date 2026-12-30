/** @import React from 'react' */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import TermLabel from '@components/ui-v2/TermLabel';
import StatusPill from '@components/ui-v2/StatusPill';
import Data from '@components/ui-v2/Data';
import MaterialSearch, {
  MaterialMatchReason,
  useMaterialSearch
} from '@components/ui-v2/MaterialSearch';
import { formatIDR } from '@lib/format';
import { normalizeQty } from '@lib/localeNumber';
/** @import { AvailableBatch } from '@services/transitions/fulfilmentRules' */
import { sequenceErrorFor, valueLimitLocked } from '@services/transitions/fulfilmentRules';
import { batchLabelText } from '../../shipments/batchChangeText';
/** @import { AsnLinesRead, LineEntry, OpenLine } from '../../shipments/asnLines' */
/** @import { CallOff } from '@services/data/types' */
import { EMPTY_LINE } from '../../shipments/asnLines';
import { ShelfLifeLineNote } from '../../shipments/ShelfLifeParts';
import { inputClass, labelClass } from '../const';
import { qty } from '../../callOffs/callOffDisplay';
import BatchCell from './BatchCell';

/**
 * The shared line editor: shipped quantity, batch, manufacturing date (on a
 * call-off ASN, BL-462b), expiry and — for a batch changed against the
 * call-off's batch data — the reason. Used by the wizard's details step and by
 * the Submit drawer; `read` is the caller's pass of the one line rule over
 * `entries`, so both paths flag the same lines. BL-462b — a material can hold
 * several batch rows (one per entry of its list); each row edits its own entry
 * by index. `callOff`:  BL-140 — the released call-off the ASN names; a
 * value-limit line is not offered unless it covers the line.
 * @type {React.FC<{ open: readonly OpenLine[]; entries: Record<string, readonly LineEntry[]>; read: AsnLinesRead; batches: Readonly<Record<string, readonly AvailableBatch[]>>; onChange: (materialCode: string, patch: Partial<LineEntry>, index?: number) => void; overShipReason: string; onReasonChange: (v: string) => void; callOff?: Pick<CallOff, 'materialCode' | 'quantity'>; showMfgDate?: boolean; }>}
 */
const AsnLinesEditor = ({
  open,
  entries,
  read,
  batches,
  onChange,
  overShipReason,
  onReasonChange,
  callOff,
  showMfgDate = false
}) => {
  const { t } = useTranslation();
  // Material C3 — the one material search over the PO's lines (MR-3 BR-04):
  // a supplier finds a line by PTI code, PTI description or its own approved
  // trade name. Hidden lines keep what was typed; the search only narrows.
  const [query, setQuery] = useState('');
  const found = useMaterialSearch(query, open, (l) => ({
    code: l.materialCode,
    description: l.description
  }));
  if (open.length === 0) {
    return <p className="text-sm text-text-tertiary">{t('fc.asn.lines.empty')}</p>;
  }
  return (
    <div className="space-y-3">
      <MaterialSearch
        mode="filter"
        query={query}
        onQueryChange={setQuery}
        testId="asn-lines-search"
      />
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-tertiary uppercase">
              <th className="text-left py-1 pr-2">{t('fc.asn.col.material')}</th>
              <th className="text-right py-1 pr-2">
                <TermLabel term="asnOpenQuantity" />
              </th>
              <th className="text-left py-1 pr-2">
                <TermLabel term="asnShippedQuantity" />
              </th>
              {/* UCX-P3 (BL-364) / UCX-F8 — the batch is required at submit
                  (BR-04), so the column carries the portal's required mark
                  like every required field, and the one message under the
                  table names the material it is missing for. */}
              <th className="text-left py-1 pr-2 after:content-['_*']">{t('fc.asn.col.batch')}</th>
              {showMfgDate && <th className="text-left py-1 pr-2">{t('fc.asn.col.mfg')}</th>}
              <th className="text-left py-1">{t('fc.asn.col.expiry')}</th>
            </tr>
          </thead>
          <tbody>
            {found.map(({ item: l, match }) => {
              // BL-462c — a several-PO form keys its entries by PO and material;
              // a one-PO form keeps the material code as the key.
              const lineKey = l.key ?? l.materialCode;
              // The material as a label names it: with its PO when the form has several.
              const labelMat = l.poReference
                ? `${l.materialCode} (${l.poReference})`
                : l.materialCode;
              const list = entries[lineKey] ?? [EMPTY_LINE];
              const rows = list.length > 0 ? list : [EMPTY_LINE];
              const multi = rows.length > 1;
              // BL-140 — a value-limit line carries no quantity: it is raised
              // against the released call-off that covers it, and it is not
              // offered as a standalone line until that call-off is named.
              const locked = valueLimitLocked(l, callOff?.materialCode);
              // BL-479 — a rejected or closed line shows its state and its fields are disabled.
              const notOpen = l.state !== undefined && l.state !== 'open';
              return rows.map((e, idx) => {
                const rowKey = idx === 0 ? lineKey : `${lineKey}-${idx + 1}`;
                const r =
                  read.lines.find(
                    (x) =>
                      (x.line.key ?? x.line.materialCode) === lineKey && (x.entryIndex ?? 0) === idx
                  ) ??
                  (idx === 0
                    ? read.lines.find((x) => (x.line.key ?? x.line.materialCode) === lineKey)
                    : undefined);
                const bad = !!r && !r.qtyOk;
                // "60.000" is refused because it reads two ways, not because it is zero.
                const qtyRead = normalizeQty(e.qty);
                const readsTwoWays = !qtyRead.ok && qtyRead.reason === 'AMBIGUOUS_QTY';
                const over = !!r && r.over;
                const valueRefusal =
                  r?.refusal === 'overCallOff' || r?.refusal === 'overValueLimit'
                    ? r.refusal
                    : null;
                // BL-326 — every quantity message on screen is named: the
                // value-limit note (the lock when no call-off covers the line,
                // else the bound it broke), the row's own bad-quantity note, and
                // the form-level over-open alert. A line can carry more than one,
                // and naming only the first left the others unannounced. Each id
                // belongs to an element this row renders on the same condition.
                const qtyNoteIds = [
                  locked || valueRefusal ? `asn-qty-${rowKey}-value-limit` : null,
                  bad ? `asn-qty-${rowKey}-invalid` : null,
                  over ? 'asn-over-open-alert' : null
                ].filter(Boolean);
                // AIB-1 BR-05 (BL-348) — each failed line shows its sequence
                // error, naming both values where two differ (AC-02: both POs).
                const seqError = read.sequenceRead
                  ? sequenceErrorFor(read.sequenceRead, l.materialCode, l.poReference)
                  : null;
                // BL-326 — the expiry's mark, the note it names and the note's
                // render all come from ONE reading, so the field can never name
                // a message that is not up.
                const expiryInvalidDate = r?.refusal === 'expiry';
                const expiryInvalid =
                  expiryInvalidDate ||
                  r?.refusal === 'expiryRequired' ||
                  r?.refusal === 'shelfLife' ||
                  (r?.shelfLife ? !r.shelfLife.ok : false);
                const expiryNoteId = expiryInvalidDate
                  ? `asn-expiry-${rowKey}-invalid`
                  : expiryInvalid
                    ? `asn-expiry-${rowKey}-note`
                    : undefined;
                const qtyLabel = multi
                  ? t('fc.asn.shippedForN', { material: labelMat, n: idx + 1 })
                  : t('fc.asn.shippedFor', { material: labelMat });
                const expiryLabel = multi
                  ? t('fc.asn.expiryForN', { material: labelMat, n: idx + 1 })
                  : t('fc.asn.expiryFor', { material: labelMat });
                const mfgLabel = multi
                  ? t('fc.asn.mfgForN', { material: labelMat, n: idx + 1 })
                  : t('fc.asn.mfgFor', { material: labelMat });
                const reasonLabel = multi
                  ? t('fc.asn.changeReasonForN', { material: labelMat, n: idx + 1 })
                  : t('fc.asn.changeReasonFor', { material: labelMat });
                const change = r?.batchChange ?? null;
                const oldLabel = change
                  ? change.oldBatch
                    ? batchLabelText(t, change.oldBatch)
                    : t('fc.asn.batch.noStored')
                  : '';
                return (
                  <tr key={rowKey} className="border-t border-border-subtle align-top">
                    {idx === 0 && (
                      <td className="py-1.5 pr-2" rowSpan={rows.length}>
                        <Data
                          as="div"
                          className="text-[length:var(--fs-label-3)] text-text-tertiary"
                        >
                          {l.materialCode}
                        </Data>
                        {l.poReference && (
                          <Data
                            as="div"
                            className="text-[length:var(--fs-label-3)] text-text-secondary"
                            data-testid={`asn-line-po-${lineKey}`}
                          >
                            {l.poReference}
                          </Data>
                        )}
                        <div className="text-text-primary">{l.description}</div>
                        {notOpen && (
                          <div className="mt-1" data-testid={`asn-line-state-${lineKey}`}>
                            <StatusPill variant={l.state === 'closed' ? 'neutral' : 'warning'}>
                              {t(
                                l.state === 'closed'
                                  ? 'oc.lineReject.closed'
                                  : l.state === 'refused'
                                    ? 'oc.lineReject.refused'
                                    : l.state === 'answerPending'
                                      ? 'oc.lineAnswer.waiting'
                                      : 'oc.lineReject.waiting'
                              )}
                            </StatusPill>
                          </div>
                        )}
                        <MaterialMatchReason match={match} testId={`asn-line-match-${lineKey}`} />
                        {seqError && (
                          <div
                            id={`asn-sequence-${lineKey}-invalid`}
                            role="alert"
                            className="mt-1 text-[length:var(--fs-label-3)] text-danger"
                          >
                            {t(`fc.asn.sequence.error.${seqError.code}`, {
                              value: seqError.value,
                              expected: seqError.expected
                            })}
                          </div>
                        )}
                      </td>
                    )}
                    {idx === 0 && (
                      <td
                        className="py-1.5 pr-2 text-right whitespace-nowrap"
                        rowSpan={rows.length}
                      >
                        {l.valueLimit !== undefined ? (
                          <Data>
                            {t('fc.asn.valueLimit.open', { value: formatIDR(l.valueLimit) })}
                          </Data>
                        ) : (
                          <Data>{`${qty(l.open)} ${l.uom}`}</Data>
                        )}
                      </td>
                    )}
                    <td className="py-1.5 pr-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={qtyLabel}
                        aria-invalid={!locked && (bad || over || valueRefusal !== null)}
                        // BL-326 / BL-140 — a value-limit line describes its own
                        // reason (the lock, or the bound it broke); an over-open
                        // line describes the form-level alert; a bad quantity
                        // describes its row note. The list above names every one
                        // that is on screen.
                        aria-describedby={qtyNoteIds.length ? qtyNoteIds.join(' ') : undefined}
                        disabled={locked || notOpen}
                        value={e.qty}
                        onChange={(ev) => onChange(lineKey, { qty: ev.target.value }, idx)}
                        className={`${inputClass} min-w-[96px] ${locked ? 'opacity-60 cursor-not-allowed' : ''}`}
                      />
                      {locked && (
                        <div
                          id={`asn-qty-${rowKey}-value-limit`}
                          className="mt-1 text-[length:var(--fs-label-3)] text-text-tertiary"
                        >
                          {t('fc.asn.valueLimit.callOffRequired')}
                        </div>
                      )}
                      {!locked && valueRefusal === 'overCallOff' && (
                        <div
                          id={`asn-qty-${rowKey}-value-limit`}
                          className="mt-1 text-[length:var(--fs-label-3)] text-danger"
                        >
                          {t('fc.asn.valueLimit.overCallOff')}
                        </div>
                      )}
                      {!locked && valueRefusal === 'overValueLimit' && (
                        <div
                          id={`asn-qty-${rowKey}-value-limit`}
                          className="mt-1 text-[length:var(--fs-label-3)] text-danger"
                        >
                          {t('fc.asn.valueLimit.overValue')}
                        </div>
                      )}
                      {bad && (
                        <div
                          id={`asn-qty-${rowKey}-invalid`}
                          className="mt-1 text-[length:var(--fs-label-3)] text-danger"
                        >
                          {t(readsTwoWays ? 'fc.asn.qty.ambiguous' : 'fc.asn.qty.invalid')}
                        </div>
                      )}
                    </td>
                    <td className="py-1.5 pr-2">
                      <BatchCell
                        materialCode={labelMat}
                        entry={e}
                        options={batches[l.materialCode] ?? []}
                        disabled={notOpen}
                        multi={multi}
                        batchNo={idx + 1}
                        onChange={(patch) => onChange(lineKey, patch, idx)}
                      />
                      {/* BL-462b — a batch changed against the call-off's batch
                          data needs a reason; the one rule names old and new. */}
                      {change && (
                        <div className="mt-1">
                          <input
                            type="text"
                            aria-label={reasonLabel}
                            aria-invalid={r?.batchChangeMissing || undefined}
                            aria-describedby={`asn-reason-${rowKey}-note`}
                            value={e.changeReason}
                            disabled={notOpen}
                            placeholder={t('fc.asn.batch.changeReasonPlaceholder')}
                            onChange={(ev) =>
                              onChange(lineKey, { changeReason: ev.target.value }, idx)
                            }
                            className={`${inputClass} min-w-[160px]`}
                          />
                          <div
                            id={`asn-reason-${rowKey}-note`}
                            className={`mt-1 text-[length:var(--fs-label-3)] ${
                              r?.batchChangeMissing ? 'text-danger' : 'text-text-tertiary'
                            }`}
                          >
                            {t('fc.asn.batch.changedFrom', {
                              old: oldLabel,
                              next: batchLabelText(t, change.newBatch)
                            })}
                          </div>
                        </div>
                      )}
                    </td>
                    {showMfgDate && (
                      <td className="py-1.5 pr-2">
                        <input
                          type="date"
                          aria-label={mfgLabel}
                          value={e.manufacturingDate}
                          disabled={notOpen}
                          onChange={(ev) =>
                            onChange(lineKey, { manufacturingDate: ev.target.value }, idx)
                          }
                          className={inputClass}
                        />
                      </td>
                    )}
                    <td className="py-1.5">
                      <input
                        type="date"
                        aria-label={expiryLabel}
                        // BL-84 — an expiry the rule refuses says which note;
                        // BL-326 — the mark and the note come from one reading.
                        aria-invalid={expiryInvalid || undefined}
                        aria-describedby={expiryNoteId}
                        value={e.expiry}
                        disabled={notOpen}
                        onChange={(ev) => onChange(lineKey, { expiry: ev.target.value }, idx)}
                        className={inputClass}
                      />
                      {/* BL-326 — an unreadable date is refused by name HERE;
                          the shelf-life note below cannot say it. */}
                      {expiryInvalidDate && (
                        <div
                          id={`asn-expiry-${rowKey}-invalid`}
                          role="alert"
                          className="mt-1 text-[length:var(--fs-label-3)] text-danger"
                        >
                          {t('fc.asn.expiry.invalid')}
                        </div>
                      )}
                      {/* MR-6 d step 4 — "Expiry <date> · <n> months left at ETA". */}
                      <ShelfLifeLineNote
                        view={r?.shelfLife ?? null}
                        expiry={e.expiry}
                        refusal={r?.refusal ?? null}
                        materialCode={l.materialCode}
                      />
                    </td>
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>
      {read.overCount > 0 && (
        <div className="bg-warning-soft border-l-2 border-warning rounded px-3 py-2 space-y-2">
          <p id="asn-over-open-alert" role="alert" className="text-xs text-warning-hover">
            {read.overCount === 1
              ? t('fc.asn.overOpen.one')
              : t('fc.asn.overOpen.other', { count: read.overCount })}
          </p>
          <label className="block">
            <span className={labelClass}>{t('fc.asn.overOpen.reason')}</span>
            <textarea
              rows={2}
              value={overShipReason}
              onChange={(ev) => onReasonChange(ev.target.value)}
              className={`${inputClass} resize-y`}
            />
          </label>
        </div>
      )}
    </div>
  );
};

export default AsnLinesEditor;
