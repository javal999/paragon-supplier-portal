// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) — the planner changes a draft's PO line with a reason,
// and combines drafts of the same supplier into one call-off (AC-6).
// ────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import { purchaseOrderStore } from '@services/data/mock/stores/purchaseOrderStore';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import BuyerCallOffs from './index';
/** @import { CallOff } from '@services/data/types' */

const PLANNER = { ...BUYER, businessRoles: SEEDED_SEAT_ROLES.buyer };
const ROUTE = '/buyer/call-offs?tab=all';

const panel = () =>
  within(/** @type {HTMLElement} */ (document.querySelector('aside[role="dialog"]')));

beforeEach(async () => {
  callOffStore.reset();
  purchaseOrderStore.reset();
  asnStore.reset();
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

const openDraft = async (/** @type {string} */ id) => {
  renderWithProviders(<BuyerCallOffs />, { identity: PLANNER, route: ROUTE });
  const row = await screen.findByTestId(`calloff-row-${id}`);
  fireEvent.click(within(row).getByRole('button', { name: /Open draft/ }));
};

describe('AC-6 — combining drafts of one supplier from the draft panel', () => {
  it('AC-6: combining draft co-0012 with co-0019 (same supplier) gives 1 draft dated the earliest need date', async () => {
    const target = /** @type {CallOff} */ (callOffStore.get('co-0012'));
    const other = /** @type {CallOff} */ (callOffStore.get('co-0019'));
    const earliest = [target.needDate, other.needDate].sort()[0];
    const before = callOffStore.all().length;
    await openDraft('co-0012');
    fireEvent.click(panel().getByTestId('calloff-combine-co-0019'));
    fireEvent.click(panel().getByTestId('calloff-combine-submit'));
    await waitFor(() => expect(callOffStore.get('co-0019')).toBeUndefined());
    const merged = /** @type {CallOff} */ (callOffStore.get('co-0012'));
    expect(merged.status).toBe('Draft');
    expect(merged.needDate).toBe(earliest);
    expect(merged.quantity).toBe(target.quantity + other.quantity);
    expect(merged.lines).toHaveLength(2);
    expect(callOffStore.all()).toHaveLength(before - 1);
  });

  it('other drafts of another supplier are not offered to combine', async () => {
    await openDraft('co-0012');
    const boxes = panel().getAllByRole('checkbox');
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
      const id = box.getAttribute('data-testid') ?? '';
      const row = callOffStore.get(id.replace('calloff-combine-', ''));
      expect(row?.supplierId).toBe('sup-007');
    }
  });
});

describe('changing a draft’s PO line with a reason', () => {
  it('the planner picks another open PO line of the same supplier and material, with a reason', async () => {
    await openDraft('co-0012');
    const select = panel().getByTestId('calloff-draft-line-0');
    fireEvent.change(select, { target: { value: 'po-024|li-024a' } });
    fireEvent.change(panel().getByLabelText('Reason'), {
      target: { value: 'Use the later PO line' }
    });
    fireEvent.click(panel().getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(/** @type {CallOff} */ (callOffStore.get('co-0012')).lines?.[0].poLineId).toBe(
        'li-024a'
      )
    );
    const row = /** @type {CallOff} */ (callOffStore.get('co-0012'));
    expect(row.lines?.[0]).toMatchObject({
      poId: 'po-024',
      poNumber: 'PO-2026-00124',
      materialCode: 'PK-PETB-8801',
      quantity: 15000
    });
    expect(row).toMatchObject({ poId: 'po-024', poNumber: 'PO-2026-00124', quantity: 15000 });
    expect(row.notes[row.notes.length - 1]).toMatchObject({
      action: 'edit',
      text: 'Use the later PO line'
    });
  });
});
