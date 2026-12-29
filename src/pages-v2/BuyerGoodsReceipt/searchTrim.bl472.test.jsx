// ────────────────────────────────────────────────────────────────────────────
// BL-472 follow-up — PTI's Goods receipts search: spaces around the query are
// ignored, and a receipt with no ASN number does not crash the search.
// ────────────────────────────────────────────────────────────────────────────

import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '@test/test-utils';
import { goodsReceiptStore } from '@services/data/mock/stores/goodsReceiptStore';
import i18n from '@lib/i18n';
import BuyerGoodsReceipt from './index';

beforeEach(() => goodsReceiptStore.reset());
afterEach(async () => {
  goodsReceiptStore.reset();
  await i18n.changeLanguage('en');
});

const searchBox = () =>
  screen.getByRole('textbox', { name: i18n.t('goodsReceipt.search.placeholder') });

describe('BL-472 follow-up — buyer goods receipts search', () => {
  it('ignores spaces around the query', async () => {
    renderWithProviders(<BuyerGoodsReceipt />);
    expect(await screen.findByText('GR-2026-015')).toBeInTheDocument();

    fireEvent.change(searchBox(), { target: { value: '  gr-2026-015  ' } });
    expect(screen.getByText('GR-2026-015')).toBeInTheDocument();
    expect(screen.queryByText('GR-2026-002')).toBeNull();
  });

  it('a receipt with no asnNumber does not crash the search', async () => {
    goodsReceiptStore.update('gr-015', (g) => {
      const next = { ...g };
      delete next.asnNumber;
      return next;
    });
    renderWithProviders(<BuyerGoodsReceipt />);
    expect(await screen.findByText('GR-2026-015')).toBeInTheDocument();

    fireEvent.change(searchBox(), { target: { value: 'PO-2026-00125' } });
    expect(screen.getByText('GR-2026-015')).toBeInTheDocument();
  });
});
