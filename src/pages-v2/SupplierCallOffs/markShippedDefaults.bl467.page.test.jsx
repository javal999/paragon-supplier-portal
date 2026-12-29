// BL-467 — after the supplier's answer, the open panel shows the same as after
// the supplier closes it and opens it again. The accepted answer used to empty
// the panel's form, so "Mark as shipped" (BL-364) showed three blank fields and
// a button that was off until the panel was opened again.
//
// The rule is checked as "the same as after a reopen", not on the three fields
// by name: a step between the answer and the shipment must not break it.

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

const panel = () => screen.getByRole('dialog', { name: 'Call-off CO-2026-0003' });

/** What the supplier can fill in or press in the open panel, as it stands now. */
const controls = () => [
  ...[...panel().querySelectorAll('input, select, textarea')].map((f) => {
    const field = /** @type {HTMLInputElement} */ (f);
    return `${field.id}=${field.type === 'radio' ? field.checked : field.value}`;
  }),
  ...within(panel())
    .getAllByRole('button')
    .map((b) => `${b.textContent}: ${/** @type {HTMLButtonElement} */ (b).disabled ? 'off' : 'on'}`)
];

/** Open the panel of CO-2026-0003 with its row's button, whatever the row offers now. */
const openFromList = async () => {
  const row = await screen.findByTestId('supplier-calloff-row-co-0003');
  fireEvent.click(within(row).getByRole('button', { name: /CO-2026-0003/ }));
  await waitFor(() => expect(panel()).toBeInTheDocument());
};

const confirm = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Send confirmation' }));
  await screen.findByTestId('supplier-calloff-dispatch');
  await waitFor(() => expect(screen.queryByText('Send confirmation')).not.toBeInTheDocument());
};

const reopen = async () => {
  fireEvent.click(within(panel()).getByRole('button', { name: 'Close panel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await openFromList();
};

describe('BL-467 — the panel after an answer shows the same as after a reopen', () => {
  it('AC-1: a call-off opened from the list', async () => {
    renderWithProviders(<SupplierCallOffs />, { identity: SUPPLIER });
    await openFromList();
    await confirm();
    const afterAnswer = controls();
    await reopen();
    expect(afterAnswer).toEqual(controls());
  });

  it('AC-2: a call-off opened from a To do link', async () => {
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs?callOff=co-0003'
    });
    await confirm();
    const afterAnswer = controls();
    await reopen();
    expect(afterAnswer).toEqual(controls());
  });

  it('AC-3: what the supplier types in the panel stays', async () => {
    renderWithProviders(<SupplierCallOffs />, {
      identity: SUPPLIER,
      route: '/supplier/call-offs?callOff=co-0003'
    });
    const comment = await screen.findByLabelText(/^Comment/);
    fireEvent.change(comment, { target: { value: 'Truck leaves at noon' } });
    expect(comment).toHaveValue('Truck leaves at noon');
  });
});
