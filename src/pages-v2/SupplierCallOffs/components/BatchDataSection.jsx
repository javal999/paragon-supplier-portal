/** @import React from 'react' */
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import Data from '@components/ui-v2/Data';
import { HandoffNotice } from '@components/ui-v2/HandoffNotice';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { useToast } from '@hooks/useToast';
import { useRefusalText } from '@hooks/useRefusalText';
import { useVerbAvailability } from '@hooks/useVerbAvailability';
import { formatDate } from '@lib/format';
import { sdcClock } from '@services/sdc';
import { useASNs, useInventory } from '@services/query/hooks';
import { useCallOffCommand } from '@services/query/commandHooks';
/** @import { CallOffBatch, CallOffDeliveryLine } from '@services/data/types' */
/** @import { BatchRefusal } from '@services/transitions/callOffBatches' */
/** @import { AvailableBatch } from '@services/transitions/fulfilmentRules' */
/** @import { CallOffView } from '@services/transitions/callOffRules' */
import {
  batchLinesOf,
  callOffBatchRefusal,
  deliveryBatches,
  openBatches
} from '@services/transitions/callOffBatches';
import { batchModeOf, batchesByMaterial } from '../../shipments/asnLines';
import { TYPE_BATCH } from '../../SupplierShipments/const';
import { inputClass, labelClass, numberOf, qty } from '../../callOffs/callOffDisplay';

/** @typedef {'declared' | 'typed'} BatchSource */

/**
 * One draft batch row in the form: text the supplier types, read once on save.
 * @typedef {{
 *   poId: string;
 *   poLineId: string;
 *   materialCode: string;
 *   batchNumber: string;
 *   batchSource: BatchSource;
 *   manufacturingDate: string;
 *   expiryDate: string;
 *   qty: string;
 * }} BatchRow
 */

/**
 * @param {CallOffBatch} b
 * @param {CallOffDeliveryLine} line
 * @returns {BatchRow}
 */
const rowOfStored = (b, line) => ({
  poId: line.poId,
  poLineId: line.poLineId,
  materialCode: line.materialCode,
  batchNumber: b.batchNumber,
  batchSource: b.source,
  manufacturingDate: b.manufacturingDate ?? '',
  expiryDate: b.expiryDate ?? '',
  qty: Number.isFinite(b.quantity) ? String(b.quantity) : ''
});

/**
 * @param {CallOffDeliveryLine} line
 * @returns {BatchRow}
 */
const emptyRow = (line) => ({
  poId: line.poId,
  poLineId: line.poLineId,
  materialCode: line.materialCode,
  batchNumber: '',
  batchSource: 'declared',
  manufacturingDate: '',
  expiryDate: '',
  qty: ''
});

/**
 * BL-463b — the batch step of a confirmed call-off: one block per delivery.
 * A delivery without batch data shows the next step "Add batch data"; once
 * saved it is "Ready to ship" and the data can be edited until the ASN is
 * submitted. The form repeats the command layer's rule (`callOffBatchRefusal`)
 * and names the line when a batch number or a manufacturing date is missing.
 * @type {React.FC<{ selected: CallOffView }>}
 */
const BatchDataSection = ({ selected }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const refusalText = useRefusalText();
  const { identity } = useCurrentIdentity();
  const availability = useVerbAvailability('calloff:dispatch');
  const inventory = useInventory();
  const asns = useASNs();
  const command = useCallOffCommand();
  const [editingId, setEditingId] = useState(/** @type {string | null} */ (null));
  const [rows, setRows] = useState(/** @type {BatchRow[]} */ ([]));
  const [refusal, setRefusal] = useState(/** @type {BatchRefusal | null} */ (null));
  const supplierId = identity.supplierId ?? '';
  const declared = useMemo(
    () => batchesByMaterial(supplierId, inventory.data?.items ?? [], asns.data?.items ?? []),
    [supplierId, inventory.data, asns.data]
  );
  const callOff = selected.callOff;
  const today = sdcClock.now().slice(0, 10);
  const held = availability.kind === 'held';

  /**
   * The lines that still have goods to ship: a line that left in full takes no
   * more batch data.
   * @param {CallOffView['deliveries'][number]} d
   */
  const toBatch = (d) =>
    batchLinesOf(callOff, d, d.id)
      .map((p, lineIndex) => ({ ...p, lineIndex }))
      .filter((p) => p.remaining > 0);

  /** @param {CallOffView['deliveries'][number]} d */
  const startEdit = (d) => {
    const stored = openBatches(callOff, d.id);
    /** @type {BatchRow[]} */
    const next = toBatch(d).flatMap(({ line }) => {
      const mine = stored.filter((b) => b.poId === line.poId && b.poLineId === line.poLineId);
      return mine.length > 0 ? mine.map((b) => rowOfStored(b, line)) : [emptyRow(line)];
    });
    setRows(next);
    setEditingId(d.id);
    setRefusal(null);
  };

  const closeEdit = () => {
    setEditingId(null);
    setRefusal(null);
  };

  /**
   * @param {number} index
   * @param {Partial<BatchRow>} patch
   */
  const patchRow = (index, patch) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  /** @param {CallOffDeliveryLine} line */
  const addRow = (line) => setRows((prev) => [...prev, emptyRow(line)]);

  /** @param {number} index */
  const removeRow = (index) => setRows((prev) => prev.filter((_, i) => i !== index));

  /** @param {CallOffView['deliveries'][number]} d */
  const save = async (d) => {
    const batches = rows.map((r) => ({
      poId: r.poId,
      poLineId: r.poLineId,
      materialCode: r.materialCode,
      batchNumber: r.batchNumber.trim(),
      manufacturingDate: r.manufacturingDate,
      ...(r.expiryDate ? { expiryDate: r.expiryDate } : {}),
      quantity: numberOf(r.qty)
    }));
    const refused = callOffBatchRefusal({
      deliveryNo: d.seq + 1,
      lines: d.lines,
      storedBatches: deliveryBatches(callOff, d.id),
      batches,
      today
    });
    if (refused) {
      setRefusal(refused);
      return;
    }
    try {
      const res = await command.mutateAsync({
        verb: 'batch',
        id: callOff.id,
        deliveryId: d.id,
        batches
      });
      if (res.status === 'failed') {
        toast({
          variant: 'warning',
          title: t('co.toast.refused'),
          description: refusalText(res.reason) ?? res.reason ?? ''
        });
        return;
      }
      toast({ variant: 'success', title: t('co.batch.savedToast', { n: d.seq + 1 }) });
      setEditingId(null);
      setRefusal(null);
    } catch {
      toast({ variant: 'error', title: t('co.toast.refused') });
    }
  };

  /**
   * @param {CallOffView['deliveries'][number]} d
   * @param {CallOffDeliveryLine} line
   * @param {number} lineIndex
   * @param {number} remaining What the line still has to ship.
   * @param {{ row: BatchRow; index: number }[]} mine
   * @param {readonly AvailableBatch[]} options
   */
  const renderLineBatches = (d, line, lineIndex, remaining, mine, options) => (
    <div
      key={`${d.id}|${line.poId}|${line.poLineId}`}
      data-testid={`calloff-batch-line-${d.id}-${lineIndex}`}
      className="space-y-2"
    >
      <p className="text-xs font-semibold text-text-secondary">
        {t('co.batch.lineTitle', {
          n: lineIndex + 1,
          material: line.materialCode,
          quantity: qty(remaining),
          uom: callOff.uom
        })}
      </p>
      {mine.map(({ row, index }, rowIndex) => {
        const n = rowIndex + 1;
        /** @type {import('../../shipments/asnLines').LineEntry} */
        const asEntry = {
          qty: row.qty,
          batch: row.batchNumber,
          manufacturingDate: '',
          expiry: row.expiryDate,
          batchSource: row.batchSource,
          changeReason: ''
        };
        const mode = batchModeOf(asEntry, options);
        const batchId = `batch-${d.id}-${index}-number`;
        const mfgId = `batch-${d.id}-${index}-mfg`;
        const expiryId = `batch-${d.id}-${index}-expiry`;
        const qtyId = `batch-${d.id}-${index}-qty`;
        return (
          <div
            key={`${row.poId}|${row.poLineId}|${index}`}
            data-testid={`calloff-batch-row-${d.id}-${index}`}
            className="grid grid-cols-2 gap-2 rounded-md border border-border-subtle p-2"
          >
            <div className="col-span-2">
              <label htmlFor={batchId} className={labelClass}>
                {t('co.batch.batchField', { material: line.materialCode, n })}
              </label>
              {options.length > 0 && mode === 'declared' ? (
                <select
                  id={batchId}
                  className={inputClass}
                  value={row.batchNumber.trim()}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === TYPE_BATCH) {
                      patchRow(index, { batchNumber: '', batchSource: 'typed' });
                      return;
                    }
                    const option = options.find((o) => o.batchNumber === value);
                    patchRow(index, {
                      batchNumber: value,
                      batchSource: 'declared',
                      // The dates belong to the batch: another batch never
                      // keeps the dates of the one chosen before.
                      expiryDate: option?.expiryDate ?? '',
                      manufacturingDate: option?.manufacturingDate ?? ''
                    });
                  }}
                >
                  <option value="">{t('fc.asn.batch.choose')}</option>
                  {options.map((o) => (
                    <option key={o.batchNumber} value={o.batchNumber}>
                      {o.expiryDate
                        ? t('fc.asn.batch.option', {
                            batch: o.batchNumber,
                            available: qty(o.available),
                            expiry: formatDate(o.expiryDate)
                          })
                        : t('fc.asn.batch.optionNoExpiry', {
                            batch: o.batchNumber,
                            available: qty(o.available)
                          })}
                    </option>
                  ))}
                  <option value={TYPE_BATCH}>{t('fc.asn.batch.typeOther')}</option>
                </select>
              ) : (
                <>
                  <input
                    id={batchId}
                    type="text"
                    className={inputClass}
                    value={row.batchNumber}
                    onChange={(e) =>
                      patchRow(index, { batchNumber: e.target.value, batchSource: 'typed' })
                    }
                    placeholder={t('supplierShipments.placeholder.batch')}
                  />
                  <div className="mt-1 text-[length:var(--fs-label-3)] text-text-tertiary">
                    {t('fc.asn.batch.notDeclaredNote')}
                  </div>
                </>
              )}
            </div>
            <div>
              <label htmlFor={mfgId} className={labelClass}>
                {t('co.batch.mfgField', { material: line.materialCode, n })}
              </label>
              <input
                id={mfgId}
                type="date"
                className={inputClass}
                value={row.manufacturingDate}
                onChange={(e) => patchRow(index, { manufacturingDate: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor={expiryId} className={labelClass}>
                {t('co.batch.expiryField', { material: line.materialCode, n })}
              </label>
              <input
                id={expiryId}
                type="date"
                className={inputClass}
                value={row.expiryDate}
                onChange={(e) => patchRow(index, { expiryDate: e.target.value })}
              />
              <p className="mt-1 text-xs text-text-tertiary">{t('co.batch.expiryHint')}</p>
            </div>
            <div>
              <label htmlFor={qtyId} className={labelClass}>
                {t('co.batch.qtyField', { material: line.materialCode, n })}
              </label>
              <input
                id={qtyId}
                inputMode="decimal"
                className={inputClass}
                value={row.qty}
                onChange={(e) => patchRow(index, { qty: e.target.value })}
              />
            </div>
            <div className="flex items-end justify-end">
              {mine.length > 1 && (
                <Button variant="secondary" onClick={() => removeRow(index)}>
                  {t('co.batch.removeRow')}
                </Button>
              )}
            </div>
          </div>
        );
      })}
      <Button
        variant="secondary"
        data-testid={`calloff-batch-add-row-${d.id}-${lineIndex}`}
        onClick={() => addRow(line)}
      >
        {t('co.batch.addRow')}
      </Button>
    </div>
  );

  return (
    <section className="space-y-3" data-testid="supplier-calloff-batches">
      <h3 className="text-label text-text-tertiary uppercase">{t('co.batch.title')}</h3>
      <HandoffNotice availability={availability} testId="handoff-calloff-batch" />
      {selected.deliveries.map((d) => {
        const stored = deliveryBatches(callOff, d.id);
        const positions = batchLinesOf(callOff, d, d.id);
        const missing = positions.reduce((sum, p) => sum + (p.open.length > 0 ? p.missing : 0), 0);
        const needs = d.state === 'awaitingBatch' || d.state === 'waitingRest';
        const editable = d.state === 'readyToShip' || d.state === 'draft';
        const editing = editingId === d.id;
        if (!needs && stored.length === 0 && !editing) return null;
        return (
          <div
            key={d.id}
            data-testid={`calloff-batch-block-${d.id}`}
            className="space-y-2 rounded-md border border-border-subtle p-3"
          >
            {selected.deliveries.length > 1 && (
              <h4 className="text-xs font-semibold text-text-secondary">
                {t('co.batch.delivery', { n: d.seq + 1 })}
              </h4>
            )}
            {editing ? (
              <div data-testid={`calloff-batch-form-${d.id}`} className="space-y-3">
                {toBatch(d).map(({ line, lineIndex, remaining }) => {
                  const mine = rows
                    .map((row, index) => ({ row, index }))
                    .filter(({ row }) => row.poId === line.poId && row.poLineId === line.poLineId);
                  return renderLineBatches(
                    d,
                    line,
                    lineIndex,
                    remaining,
                    mine,
                    declared[line.materialCode] ?? []
                  );
                })}
                {refusal && (
                  <p
                    role="alert"
                    data-testid={`calloff-batch-refusal-${d.id}`}
                    className="text-sm text-danger"
                  >
                    {t(`co.batch.refusal.${refusal.code}`, {
                      line: refusal.lineNo,
                      material: refusal.materialCode,
                      n: refusal.deliveryNo,
                      batch: refusal.batchNumber,
                      sum: refusal.sum,
                      cap: refusal.cap,
                      today: refusal.today
                    })}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={closeEdit}>
                    {t('co.batch.cancel')}
                  </Button>
                  <Button
                    variant="outline"
                    data-testid={`calloff-batch-save-${d.id}`}
                    disabled={command.isPending}
                    onClick={() => void save(d)}
                  >
                    {t('co.batch.save')}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {stored.length > 0 && (
                  <ul data-testid={`calloff-batch-list-${d.id}`} className="space-y-1 text-sm">
                    {positions.flatMap((p, lineIndex) =>
                      p.batches.map((b, i) => (
                        // eslint-disable-next-line react/no-array-index-key -- stored batches carry no id; two rows may share a batch number
                        <li key={`${p.key}|${b.batchNumber}|${i}`}>
                          {positions.length > 1 && (
                            <span className="text-text-tertiary">
                              {t('co.batch.lineTitle', {
                                n: lineIndex + 1,
                                material: p.line.materialCode,
                                quantity: qty(p.line.quantity),
                                uom: callOff.uom
                              })}{' '}
                              ·{' '}
                            </span>
                          )}
                          <Data>{b.batchNumber}</Data> ·{' '}
                          {b.manufacturingDate && (
                            <>{t('co.batch.made', { date: formatDate(b.manufacturingDate) })} · </>
                          )}
                          {b.expiryDate
                            ? t('co.batch.expires', { date: formatDate(b.expiryDate) })
                            : t('co.batch.noExpiry')}{' '}
                          · <Data>{`${qty(b.quantity)} ${callOff.uom}`}</Data>
                          {b.source === 'typed' && <> · {t('fc.asn.batch.notDeclared')}</>}
                          {b.asnNumber && (
                            <>
                              {' '}
                              · <Data>{b.asnNumber}</Data>
                            </>
                          )}
                        </li>
                      ))
                    )}
                  </ul>
                )}
                {missing > 0 && (
                  <p
                    data-testid={`calloff-batch-missing-${d.id}`}
                    className="text-xs text-warning-hover"
                  >
                    {t('co.batch.missing', { quantity: qty(missing), uom: callOff.uom })}
                  </p>
                )}
                {held && needs && (
                  <Button
                    variant="outline"
                    data-testid={`calloff-add-batch-${d.id}`}
                    onClick={() => startEdit(d)}
                  >
                    {t('co.batch.add')}
                  </Button>
                )}
                {held && editable && (
                  <Button
                    variant="secondary"
                    data-testid={`calloff-edit-batch-${d.id}`}
                    onClick={() => startEdit(d)}
                  >
                    {t('co.batch.edit')}
                  </Button>
                )}
              </>
            )}
          </div>
        );
      })}
    </section>
  );
};

export default BatchDataSection;
