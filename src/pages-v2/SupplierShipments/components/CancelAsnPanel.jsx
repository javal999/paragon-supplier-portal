/** @import React from 'react' */
import { useTranslation } from 'react-i18next';
import Button from '@components/ui-v2/Button';
import SidePanel from '@components/ui-v2/SidePanel';
import { NOTE_REQUIRED_CODE } from '@services/transitions/reasonCodes';
import { useActiveReasonCodes, useReasonLabel } from '../../admin/reasonCodeDisplay';
import { inputClass, labelClass } from '../const';

/**
 * REQ-E07-04 — the confirm drawer for withdrawing an ASN before receipt
 * (`t_asn_cancel`). Open while `cancelTarget` names an ASN.
 * BL-476 — the cancel names a reason from the `asnCancel` list; `other` needs
 * a note. The form refuses what the command layer refuses (`asnCancelRefusal`).
 * @type {React.FC<{ cancelTarget: string | null; onClose: () => void; onConfirm: () => void; pending: boolean; reason: string; onReasonChange: (value: string) => void; note: string; onNoteChange: (value: string) => void; refusal: string | null }>}
 */
const CancelAsnPanel = ({
  cancelTarget,
  onClose,
  onConfirm,
  pending,
  reason,
  onReasonChange,
  note,
  onNoteChange,
  refusal
}) => {
  const { t } = useTranslation();
  const reasons = useActiveReasonCodes('asnCancel');
  const reasonLabel = useReasonLabel();
  const noteRequired =
    reason === NOTE_REQUIRED_CODE && (typeof note !== 'string' || note.trim() === '');
  return (
    <SidePanel
      open={cancelTarget !== null}
      onClose={onClose}
      title={cancelTarget ? t('fc.asn.cancel.title', { asnNumber: cancelTarget }) : ''}
      footerActions={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('fc.asn.cancel.keep')}
          </Button>
          <Button
            variant="outline"
            onClick={onConfirm}
            disabled={pending || refusal !== null}
            data-testid="asn-cancel-confirm"
          >
            {t('fc.asn.cancel.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-text-secondary">{t('fc.asn.cancel.body')}</p>
        <p className="text-sm text-text-secondary">{t('fc.asn.cancel.editHint')}</p>
        <div>
          <label htmlFor="asn-cancel-reason" className={labelClass}>
            {t('fc.asn.cancel.reason')}
          </label>
          <select
            id="asn-cancel-reason"
            className={inputClass}
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
          >
            <option value="">{t('fc.asn.cancel.reason.select')}</option>
            {reasons.map((code) => (
              <option key={code} value={code}>
                {reasonLabel('asnCancel', code)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="asn-cancel-note" className={labelClass}>
            {t('fc.asn.cancel.note')}
          </label>
          <textarea
            id="asn-cancel-note"
            rows={3}
            className={inputClass}
            aria-required={reason === NOTE_REQUIRED_CODE}
            aria-describedby="asn-cancel-note-hint"
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
          />
          <p id="asn-cancel-note-hint" className="text-xs text-text-tertiary mt-1">
            {t('fc.asn.cancel.noteHint')}
          </p>
          {noteRequired && (
            <p
              role="alert"
              className="text-xs text-warning-hover mt-1"
              data-testid="asn-cancel-note-required"
            >
              {t('fc.asn.cancel.noteRequired')}
            </p>
          )}
        </div>
      </div>
    </SidePanel>
  );
};

export default CancelAsnPanel;
