// ─────────────────────────────────────────────────────────────────────────────
// BL-463b (task 12B) — item 8: a row on the supplier's To do lists the
// deliveries without batch data, the earliest date first.
// ─────────────────────────────────────────────────────────────────────────────

import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import { sdcClock } from '@services/sdc';
import { callOffViews, deliveriesAwaitingBatch } from '@services/transitions/callOffRules';
import SupplierHome from './SupplierHome';

beforeEach(async () => {
  callOffStore.reset();
  asnStore.reset();
  purchaseOrderStore.reset();
  goodsReceiptStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('BL-463b — the supplier To do lists deliveries without batch data', () => {
  it('item 8: the row counts the deliveries without batch data and lists them, the earliest date first', async () => {
    const views = callOffViews(
      callOffStore.all(),
      asnStore.all(),
      goodsReceiptStore.all(),
      sdcClock.now()
    ).filter((v) => v.callOff.supplierId === SUPPLIER.supplierId);
    const due = deliveriesAwaitingBatch(views);
    expect(due.length).toBeGreaterThan(1);
    const dates = due.map((d) => d.date);
    expect([...dates].sort()).toEqual(dates);

    renderWithProviders(<SupplierHome />, { identity: SUPPLIER, route: '/supplier/home' });
    const row = await screen.findByTestId('home-task-calloffs-batch', {}, { timeout: 8000 });
    expect(row).toHaveTextContent(i18n.t('hub.home.task.sup.callOffsBatch'));
    expect(row.textContent?.trimStart().startsWith(String(due.length))).toBe(true);

    const detail = await screen.findByTestId('home-task-detail-calloffs-batch');
    const text = detail.textContent ?? '';
    let at = -1;
    for (const d of due) {
      const token = `${d.callOffNumber} · delivery ${d.n}`;
      const next = text.indexOf(token, at + 1);
      expect(next, `${token} after index ${at} in "${text}"`).toBeGreaterThan(at);
      at = next;
    }
  });
});
