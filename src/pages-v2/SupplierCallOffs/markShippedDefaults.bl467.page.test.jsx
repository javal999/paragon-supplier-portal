// BL-467 — "Mark as shipped" starts from the call-off's own values (BL-364)
// also right after the supplier's answer. The answer used to empty the form, so
// the step showed three blank fields and a button that was off, until the
// supplier closed the panel and opened it again.

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { asnStore } from '@services/data/mock/stores/asnStore';
import { callOffStore } from '@services/data/mock/stores/callOffStore';
import SupplierCallOffs from './index';

beforeEach(() => {
  callOffStore.reset();
  asnStore.reset();
});

/** The three fields of the step, by label. */
const values = () =>
  ['Shipped date', 'Expected arrival', /^Quantity/].map(
    (name) => /** @type {HTMLInputElement} */ (screen.getByLabelText(name)).value
  );

const confirm = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Send confirmation' }));
  await screen.findByTestId('supplier-calloff-dispatch');
};

describe('BL-467 — "Mark as shipped" is filled right after a confirmation', () => {
  it('AC-1: a call-off opened from the list', async () => {
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    const row = await screen.findByTestId('supplier-calloff-row-co-0003');
    fireEvent.click(within(row).getByRole('button', { name: 'Respond CO-2026-0003' }));
    await confirm();
    await waitFor(() => expect(values()).toEqual(['2026-08-31', '2026-09-07', '15000']));
    await waitFor(() => expect(screen.getByTestId('calloff-mark-shipped')).toBeEnabled());
  });

  it('AC-2: a call-off opened from a To do link', async () => {
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs?callOff=co-0003'
    });
    await confirm();
    await waitFor(() => expect(values()).toEqual(['2026-08-31', '2026-09-07', '15000']));
  });

  it('AC-3: what the supplier types after the confirmation stays', async () => {
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs?callOff=co-0003'
    });
    await confirm();
    fireEvent.change(screen.getByLabelText(/^Quantity/), { target: { value: '14000' } });
    expect(values()).toEqual(['2026-08-31', '2026-09-07', '14000']);
  });
});
