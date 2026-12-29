/** @import React from 'react' */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Data from '@components/ui-v2/Data';
import { useSafetyStock } from '@services/query/hooks';
import { COVER_WEEKS_DEFAULT, meanOf, protectionBuffer } from '@services/transitions/bufferModelA';
import { qty } from './inventoryDisplay';
import { qtyOf } from '../materialPlan/planDisplay';

// ─────────────────────────────────────────────────────────────────────────────
// BL-482b (CLO-8) — the protection buffer on the PTI Capacity page.
//
// Reads the SAME Safety stock targets read (`useSafetyStock`) and the same model
// A rule (`bufferModelA.protectionBuffer`) as Safety stock targets. One row per
// supplier × material: average LTP A, average LTP B, cover weeks and the buffer.
// No monthly rows, no level rule, no production MPQ. Each average shows when
// it is known; a missing LTP B or lead time reads "Not available" in its own
// column, never 0, and the buffer stays "Not available" when either is missing.
// When the planner switched protectionBufferOn off for the material, the buffer
// cell says "Switched off" — the same words as Safety stock targets.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @typedef {{
 *   readonly supplierId: string;
 *   readonly supplierName: string;
 *   readonly materialCode: string;
 *   readonly materialLabel: string;
 *   readonly uom: import('@services/data/types').MaterialSafetyStockView['uom'];
 *   readonly avgA: number | null;
 *   readonly avgB: number | null;
 *   readonly coverWeeks: number;
 *   readonly value: number | null;
 *   readonly protectionOn: boolean;
 * }} ProtectionRow
 */

/**
 * @type {React.FC<{ supplierId: string | null; materialCode: string | null }>}
 */
const ProtectionBufferSection = ({ supplierId, materialCode }) => {
  const { t } = useTranslation();
  const query = useSafetyStock();
  const rows = useMemo(() => {
    /** @type {ProtectionRow[]} */
    const out = [];
    for (const m of query.data?.materials ?? []) {
      for (const s of m.osip?.suppliers ?? []) {
        const coverWeeks = s.coverWeeks ?? COVER_WEEKS_DEFAULT;
        const p = protectionBuffer({
          ltpA: s.ltp,
          ltpB: s.ltpB ?? null,
          leadTimeWeeks: s.leadTimeWeeks,
          coverWeeks
        });
        // Each average is shown when its own series supports it; protectionBuffer
        // returns both as null when either is missing, which would hide a known
        // LTP A average when only LTP B is missing. The buffer still uses p.value.
        const leadWeeks = Math.max(0, Math.round(s.leadTimeWeeks));
        const avgA = meanOf(s.ltp.slice(0, leadWeeks));
        const avgB = s.ltpB == null ? null : meanOf(s.ltpB.slice(0, leadWeeks));
        out.push({
          supplierId: s.supplierId,
          supplierName: s.supplierName,
          materialCode: m.materialCode,
          materialLabel: m.materialLabel,
          uom: m.uom,
          avgA,
          avgB,
          coverWeeks,
          value: p.value,
          protectionOn: s.protectionOn !== false
        });
      }
    }
    return out.sort(
      (a, b) =>
        a.supplierName.localeCompare(b.supplierName) || a.materialCode.localeCompare(b.materialCode)
    );
  }, [query.data]);
  const shown = rows.filter(
    (r) =>
      (supplierId === null || r.supplierId === supplierId) &&
      (materialCode === null || r.materialCode === materialCode)
  );
  /** @param {ProtectionRow} r */
  const keyOf = (r) => `${r.supplierId}-${r.materialCode}`;
  /** @param {number | null} n */
  const avgText = (n) =>
    n === null ? (
      <span className="text-xs text-text-tertiary">{t('buffers.protection.notAvailable')}</span>
    ) : (
      <Data>{qty(n)}</Data>
    );

  return (
    <section
      className="mt-6 bg-bg-surface border border-border-subtle rounded-lg shadow-sm"
      data-testid="protection-buffer"
      aria-labelledby="protection-buffer-title"
    >
      <div className="px-4 pt-3 pb-2">
        <h2 id="protection-buffer-title" className="text-sm font-semibold text-text-primary">
          {t('buffers.protection.title')}
        </h2>
        <p className="text-xs text-text-tertiary mt-1">{t('buffers.protection.subtitle')}</p>
      </div>
      {query.isPending ? (
        <p className="px-4 pb-4 text-sm text-text-tertiary">{t('buffers.protection.loading')}</p>
      ) : query.isError ? (
        <p className="px-4 pb-4 text-sm text-danger" role="alert">
          {t('buffers.protection.error')}
        </p>
      ) : shown.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-text-tertiary" data-testid="protection-buffer-empty">
          {t('buffers.protection.empty')}
        </p>
      ) : (
        <div className="relative w-full min-w-0 overflow-x-auto border-t border-border-subtle">
          <table className="w-full text-sm" data-testid="protection-buffer-table">
            <thead>
              <tr className="text-label text-text-tertiary uppercase bg-bg-hover">
                <th className="text-left px-4 py-2">{t('buffers.protection.col.supplier')}</th>
                <th className="text-left px-4 py-2">{t('buffers.protection.col.material')}</th>
                <th className="text-right px-4 py-2">{t('buffers.protection.col.avgA')}</th>
                <th className="text-right px-4 py-2">{t('buffers.protection.col.avgB')}</th>
                <th className="text-right px-4 py-2">{t('buffers.protection.col.coverWeeks')}</th>
                <th className="text-right px-4 py-2">{t('buffers.protection.col.buffer')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const k = keyOf(r);
                return (
                  <tr
                    key={k}
                    className="border-t border-border-subtle"
                    data-testid={`protection-buffer-row-${k}`}
                  >
                    <td className="px-4 py-2 align-top text-text-primary">{r.supplierName}</td>
                    <td className="px-4 py-2 align-top">
                      <Data>{r.materialCode}</Data>
                      <span className="block text-xs text-text-tertiary">
                        {r.materialLabel}
                        {r.uom ? ` · ${r.uom}` : ''}
                      </span>
                    </td>
                    <td
                      className="px-4 py-2 align-top text-right"
                      data-testid={`protection-buffer-avg-a-${k}`}
                    >
                      {avgText(r.avgA)}
                    </td>
                    <td
                      className="px-4 py-2 align-top text-right"
                      data-testid={`protection-buffer-avg-b-${k}`}
                    >
                      {avgText(r.avgB)}
                    </td>
                    <td
                      className="px-4 py-2 align-top text-right"
                      data-testid={`protection-buffer-cover-weeks-${k}`}
                    >
                      <Data>{r.coverWeeks}</Data>
                    </td>
                    <td className="px-4 py-2 align-top text-right font-semibold">
                      <span data-testid={`protection-buffer-value-${k}`}>
                        {!r.protectionOn ? (
                          <span className="text-xs text-text-tertiary">
                            {t('buffers.protection.switchedOff')}
                          </span>
                        ) : r.value === null ? (
                          <span className="text-xs text-text-tertiary">
                            {t('buffers.protection.notAvailable')}
                          </span>
                        ) : (
                          <Data>{`${qtyOf(r.value, r.uom)} ${r.uom}`}</Data>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default ProtectionBufferSection;
