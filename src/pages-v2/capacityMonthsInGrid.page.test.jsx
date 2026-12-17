// ─────────────────────────────────────────────────────────────────────────────
// Supplier Capacity — months in the grid, Clear all, Save as draft.
//
// Owner decision (supersedes CAP-2 BR-05 "Monthly is read only" for the later
// months and the separate "capacity by month" form of PEX-4 / BL-269): the months
// the weekly entry does not cover are columns of the one table, in MONTHLY view
// only (Weekly is the 13 weeks, with a guide to Monthly); one Submit sends the
// weeks and any typed months; "Clear all" empties a row in the form only;
// "Save as draft" keeps unsaved edits in this browser and sends nothing.
//
// The expected months are read from the same rule the page reads
// (`isMonthlyEntryMonth` over the heads-up read), never counted by hand.
// ─────────────────────────────────────────────────────────────────────────────

import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { capacityStore, inventoryAlertLedger } from '@services/data/mock/stores/inventoryHubStores';
import { capacityMonthStore } from '@services/data/mock/stores/capacityMonthStore';
import { allCapacityPlans } from '@services/data/mock/inventoryReadModel';
import { sdcClock } from '@services/sdc';
import { formatDate } from '@lib/format';
import i18n from '@lib/i18n';
import { inventoryCapacityEn, inventoryCapacityId } from '@lib/i18n/inventoryCapacity';
import { weekGridEn, weekGridId } from '@lib/i18n/weekGrid';
import { CAPACITY_DRAFT_PREFIX } from './inventory/capacityDraft';
import SupplierCapacity from './SupplierCapacity';

const clearDrafts = () => {
  for (const k of Object.keys(window.localStorage))
    if (k.startsWith(CAPACITY_DRAFT_PREFIX) || k.startsWith('paragon.weekGridView.'))
      window.localStorage.removeItem(k);
};

beforeEach(async () => {
  capacityStore.reset();
  capacityMonthStore.reset();
  inventoryAlertLedger.reset();
  sdcClock.reset();
  clearDrafts();
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  clearDrafts();
});

const ROUTE = '/supplier/capacity?group=pg-MG-20';

const plan = () => {
  const p = allCapacityPlans().find(
    (x) => x.supplierId === 'sup-007' && x.planningGroupId === 'pg-MG-20'
  );
  if (!p?.latest) throw new Error('population: sup-007 pg-MG-20 has no submission');
  return p;
};

/** @param {string} week */
const allocatedInput = (week) =>
  /** @type {HTMLInputElement} */ (
    screen.getByLabelText(`Allocated capacity for the week of ${formatDate(week)}`)
  );
/** @param {string} week */
const upsideInput = (week) =>
  /** @type {HTMLInputElement} */ (
    screen.getByLabelText(`Additional capacity for the week of ${formatDate(week)}`)
  );
const MONTH_LABEL = /^(Allocated capacity|Additional capacity) for [A-Z][a-z]{2} \d{4}$/;
const monthInputs = (/** @type {'Allocated capacity' | 'Additional capacity'} */ kind) =>
  /** @type {HTMLInputElement[]} */ (
    screen
      .queryAllByLabelText(MONTH_LABEL)
      .filter((el) => el.getAttribute('aria-label')?.startsWith(kind))
  );
const trailingHeaders = () => [...document.querySelectorAll('thead th[data-trailing="true"]')];

const open = async (route = ROUTE) => {
  renderWithProviders(<SupplierCapacity />, { identity: SUPPLIER, route });
  const p = plan();
  await screen.findByLabelText(`Allocated capacity for the week of ${formatDate(p.weeks[0].week)}`);
  // The later months arrive from their own read: the guide to Monthly shows once they are in.
  await screen.findByTestId('capacity-months-guide');
  return p;
};
const monthly = () => fireEvent.click(screen.getByRole('button', { name: 'Monthly' }));
const weekly = () => fireEvent.click(screen.getByRole('button', { name: 'Weekly' }));

describe('one table: the weeks, then the later months', () => {
  it('Weekly is the 13 weeks only; the months are columns of Monthly, with no separate form', async () => {
    const p = await open();
    expect(p.weeks).toHaveLength(13);
    expect(trailingHeaders()).toHaveLength(0);
    expect(monthInputs('Allocated capacity')).toHaveLength(0);
    monthly();
    expect(screen.queryByTestId('capacity-month-entry')).toBeNull();
    expect(screen.queryByTestId('capacity-month-save')).toBeNull();
    // Population control: the months are the ones the heads-up rule offers.
    const heads = trailingHeaders();
    expect(heads.length).toBeGreaterThan(0);
    // Each month column has an Allocated and an Additional capacity input.
    expect(monthInputs('Allocated capacity')).toHaveLength(heads.length);
    expect(monthInputs('Additional capacity')).toHaveLength(heads.length);
    // The header is the month name over the weeks it covers (`Dec` over `W50-W53`).
    for (const h of heads) {
      const [name, range] = [...h.querySelectorAll('div')]
        .map((d) => d.textContent ?? '')
        .filter(Boolean);
      expect(name).toMatch(/^[A-Z][a-z]{2}$/);
      expect(range).toMatch(/^W\d+(-W\d+)?$/);
    }
    // One plain table: no band row, no divider or tint on the month columns.
    expect(document.querySelectorAll('thead tr')).toHaveLength(1);
    for (const h of heads) expect(h.className).not.toMatch(/border-l|bg-action|bg-warning/);
  });

  it('every header has the same shape, and "This week" sits above its W line', async () => {
    const p = await open();
    const ths = () =>
      [...document.querySelectorAll('thead th')].filter((th) => !th.hasAttribute('data-label-col'));
    // Same number of lines in every header: a fixed top line, then two.
    for (const th of ths()) {
      const lines = [...th.children].filter((c) => c.tagName === 'DIV');
      expect(lines).toHaveLength(3);
      expect(lines[0].className).toContain('h-4');
    }
    const current = screen.getByTestId(`capacity-week-${p.weeks[0].week}`);
    const lines = [...current.children];
    expect(lines[0]).toHaveTextContent('This week');
    expect(lines[1]).toHaveTextContent(`W`);
    // The other columns leave that line empty.
    for (const th of ths().filter((x) => x !== current))
      expect(th.children[0]).toBeEmptyDOMElement();
    // Monthly: the month columns keep the same shape, with an empty top line.
    monthly();
    for (const th of ths()) {
      const divs = [...th.children].filter((c) => c.tagName === 'DIV');
      expect(divs).toHaveLength(3);
      expect(divs[0].className).toContain('h-4');
    }
  });

  it('in Monthly the 13 weeks are read-only month groups and the later months are editable', async () => {
    const p = await open();
    monthly();
    const count = trailingHeaders().length;
    expect(count).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/for the week of/)).toBeNull();
    expect(monthInputs('Allocated capacity')).toHaveLength(count);
    expect(screen.getByTestId('capacity-grid-readonly')).toHaveTextContent(
      'Confirm the later months in the columns after them'
    );
    const first = monthInputs('Allocated capacity')[0];
    fireEvent.change(first, { target: { value: '12345' } });
    expect(first.value).toBe('12,345');
    // Switching back keeps what was typed.
    weekly();
    expect(allocatedInput(p.weeks[0].week)).toBeInTheDocument();
    monthly();
    expect(monthInputs('Allocated capacity')[0].value).toBe('12,345');
  });
});

describe('the guide from the weeks to the months', () => {
  it('Weekly says the next months are still to confirm and opens Monthly', async () => {
    await open();
    const guide = screen.getByTestId('capacity-months-guide');
    expect(guide).toHaveTextContent(/Next: confirm the next \d+ months in Monthly view\./);
    expect(guide).not.toHaveAttribute('data-just-sent');
    fireEvent.click(screen.getByTestId('capacity-months-guide-open'));
    expect(trailingHeaders().length).toBeGreaterThan(0);
    // In Monthly the guide is not needed: the months are right there.
    expect(screen.queryByTestId('capacity-months-guide')).toBeNull();
  });

  it('after the weeks are submitted it says so, and the next step is the months', async () => {
    const p = await open();
    const before = p.latest?.id;
    fireEvent.click(screen.getByTestId('capacity-submit'));
    await waitFor(() => expect(plan().latest?.id).not.toBe(before));
    await waitFor(() =>
      expect(screen.getByTestId('capacity-months-guide')).toHaveAttribute('data-just-sent', 'true')
    );
    expect(screen.getByTestId('capacity-months-guide')).toHaveTextContent(
      /The weeks are submitted\. Next: confirm the next \d+ months in Monthly view\./
    );
  });

  it('is gone once every month has a figure', async () => {
    await open();
    monthly();
    for (const m of monthInputs('Allocated capacity'))
      fireEvent.change(m, { target: { value: '100' } });
    weekly();
    expect(screen.queryByTestId('capacity-months-guide')).toBeNull();
  });
});

describe('Submit sends the weeks and any typed months', () => {
  it('with no month typed it sends the weeks only and makes no monthly call', async () => {
    const p = await open();
    const latestBefore = p.latest?.id;
    fireEvent.click(screen.getByTestId('capacity-submit'));
    await waitFor(() => expect(plan().latest?.id).not.toBe(latestBefore));
    expect(capacityMonthStore.all()).toHaveLength(0);
  });

  it('with only a month typed (weeks untouched) it sends the months, not a duplicate weekly row', async () => {
    const p = await open();
    const latestBefore = p.latest?.id;
    const submissions = capacityStore.all().length;
    monthly();
    fireEvent.change(monthInputs('Allocated capacity')[0], { target: { value: '9000' } });
    fireEvent.change(monthInputs('Additional capacity')[0], { target: { value: '500' } });
    fireEvent.click(screen.getByTestId('capacity-submit'));
    await waitFor(() => expect(capacityMonthStore.all()).toHaveLength(1));
    const sent = capacityMonthStore.all()[0];
    expect(sent.months).toHaveLength(1);
    expect(sent.months[0]).toMatchObject({ allocated: 9000, upside: 500 });
    expect(plan().latest?.id).toBe(latestBefore);
    expect(capacityStore.all()).toHaveLength(submissions);
  });

  it('with a week changed and a month typed it sends the weeks, then the month', async () => {
    const p = await open();
    const latestBefore = p.latest?.id;
    fireEvent.change(upsideInput(p.weeks[2].week), { target: { value: '123' } });
    monthly();
    fireEvent.change(monthInputs('Allocated capacity')[0], { target: { value: '9000' } });
    fireEvent.click(screen.getByTestId('capacity-submit'));
    await waitFor(() => expect(capacityMonthStore.all()).toHaveLength(1));
    expect(plan().latest?.id).not.toBe(latestBefore);
  });

  it('a month with additional capacity but no capacity is refused in the form and nothing is sent', async () => {
    await open();
    monthly();
    fireEvent.change(monthInputs('Additional capacity')[0], { target: { value: '500' } });
    expect(screen.getByTestId('capacity-month-refusal')).toHaveTextContent(
      /Enter the allocated capacity for/
    );
    expect(screen.getByTestId('capacity-submit')).toBeDisabled();
    // From Weekly the same refusal points at Monthly, where the month is.
    expect(screen.queryByTestId('capacity-month-refusal-open')).toBeNull();
    weekly();
    fireEvent.click(screen.getByTestId('capacity-month-refusal-open'));
    expect(trailingHeaders().length).toBeGreaterThan(0);
  });
});

describe('Copy and Clear all', () => {
  it('Weekly: Additional capacity has no copy; Allocated has copy and Clear all; no month controls', async () => {
    await open();
    expect(screen.queryByTestId('capacity-copy-upside')).toBeNull();
    expect(screen.getByTestId('capacity-copy-allocated')).toBeInTheDocument();
    expect(screen.getByTestId('capacity-clear-allocated')).toBeInTheDocument();
    expect(screen.queryByTestId('capacity-copy-months')).toBeNull();
    expect(screen.queryByTestId('capacity-clear-months-allocated')).toBeNull();
  });

  it('copy fills the 13 weeks only, never a month column', async () => {
    const p = await open();
    monthly();
    fireEvent.change(monthInputs('Allocated capacity')[0], { target: { value: '777' } });
    weekly();
    const value = String(Math.max(...p.weeks.map((w) => w.demand)) + 1000);
    fireEvent.change(allocatedInput(p.weeks[0].week), { target: { value } });
    fireEvent.click(screen.getByTestId('capacity-copy-allocated'));
    for (const w of p.weeks)
      expect(allocatedInput(w.week).value).toBe(Number(value).toLocaleString('en-US'));
    monthly();
    expect(monthInputs('Allocated capacity')[0].value).toBe('777');
  });

  it('Weekly Clear all empties the weeks only and sends nothing until Submit', async () => {
    const p = await open();
    const submissions = capacityStore.all().length;
    monthly();
    fireEvent.change(monthInputs('Allocated capacity')[0], { target: { value: '900' } });
    weekly();
    fireEvent.click(screen.getByTestId('capacity-clear-allocated'));
    for (const w of p.weeks) expect(allocatedInput(w.week).value).toBe('');
    expect(capacityStore.all()).toHaveLength(submissions);
    expect(capacityMonthStore.all()).toHaveLength(0);
    expect(screen.getByTestId('capacity-refusal')).toBeInTheDocument();
    expect(screen.getByTestId('capacity-submit')).toBeDisabled();
    monthly();
    expect(monthInputs('Allocated capacity')[0].value).toBe('900');
  });

  it('Weekly Clear all on Additional capacity empties the row and leaves Allocated alone', async () => {
    const p = await open();
    const allocatedBefore = p.weeks.map((w) => allocatedInput(w.week).value);
    fireEvent.change(upsideInput(p.weeks[1].week), { target: { value: '55' } });
    fireEvent.click(screen.getByTestId('capacity-clear-upside'));
    for (const w of p.weeks) expect(upsideInput(w.week).value).toBe('');
    expect(p.weeks.map((w) => allocatedInput(w.week).value)).toEqual(allocatedBefore);
    // Clearing the figure also clears its per-week confirmation.
    expect(document.querySelectorAll('[data-testid^="capacity-confirm-upside-"]')).toHaveLength(0);
  });

  it('Monthly Clear all empties the months of that row only', async () => {
    const p = await open();
    const weeksBefore = p.weeks.map((w) => allocatedInput(w.week).value);
    monthly();
    fireEvent.change(monthInputs('Allocated capacity')[0], { target: { value: '900' } });
    fireEvent.change(monthInputs('Additional capacity')[0], { target: { value: '90' } });
    fireEvent.click(screen.getByTestId('capacity-clear-months-upside'));
    for (const m of monthInputs('Additional capacity')) expect(m.value).toBe('');
    expect(monthInputs('Allocated capacity')[0].value).toBe('900');
    fireEvent.click(screen.getByTestId('capacity-clear-months-allocated'));
    for (const m of monthInputs('Allocated capacity')) expect(m.value).toBe('');
    weekly();
    expect(p.weeks.map((w) => allocatedInput(w.week).value)).toEqual(weeksBefore);
  });
});

describe('Clear all appears only when the row has a value', () => {
  it('Weekly: present while the row holds a figure, gone once it is cleared or emptied by hand', async () => {
    const p = await open();
    // Known-bad control first: the seeded rows hold figures, so both are offered.
    expect(screen.getByTestId('capacity-clear-allocated')).toBeInTheDocument();
    expect(screen.getByTestId('capacity-clear-upside')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('capacity-clear-allocated'));
    expect(screen.queryByTestId('capacity-clear-allocated')).toBeNull();
    // Emptying the last figure by hand also removes it.
    fireEvent.click(screen.getByTestId('capacity-clear-upside'));
    expect(screen.queryByTestId('capacity-clear-upside')).toBeNull();
    fireEvent.change(upsideInput(p.weeks[1].week), { target: { value: '5' } });
    expect(screen.getByTestId('capacity-clear-upside')).toBeInTheDocument();
    fireEvent.change(upsideInput(p.weeks[1].week), { target: { value: '' } });
    expect(screen.queryByTestId('capacity-clear-upside')).toBeNull();
  });

  it('Monthly: absent until a month has a figure, per row', async () => {
    await open();
    monthly();
    expect(screen.queryByTestId('capacity-clear-months-allocated')).toBeNull();
    expect(screen.queryByTestId('capacity-clear-months-upside')).toBeNull();
    fireEvent.change(monthInputs('Allocated capacity')[2], { target: { value: '70' } });
    expect(screen.getByTestId('capacity-clear-months-allocated')).toBeInTheDocument();
    expect(screen.queryByTestId('capacity-clear-months-upside')).toBeNull();
    fireEvent.change(monthInputs('Additional capacity')[0], { target: { value: '7' } });
    expect(screen.getByTestId('capacity-clear-months-upside')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('capacity-clear-months-allocated'));
    expect(screen.queryByTestId('capacity-clear-months-allocated')).toBeNull();
    expect(screen.getByTestId('capacity-clear-months-upside')).toBeInTheDocument();
  });
});

describe('Copy to all months', () => {
  it('Monthly: copies the first month into the other months of Allocated, never into the weeks', async () => {
    const p = await open();
    const weeksBefore = p.weeks.map((w) => allocatedInput(w.week).value);
    monthly();
    const copy = screen.getByTestId('capacity-copy-months');
    // Known-bad control: with the first month empty there is nothing to copy.
    expect(copy).toBeDisabled();
    fireEvent.change(monthInputs('Allocated capacity')[0], { target: { value: '4200' } });
    expect(copy).toBeEnabled();
    fireEvent.click(copy);
    const months = monthInputs('Allocated capacity');
    expect(months.length).toBeGreaterThan(1);
    for (const m of months) expect(m.value).toBe('4,200');
    // Nothing sent.
    expect(capacityMonthStore.all()).toHaveLength(0);
    weekly();
    expect(p.weeks.map((w) => allocatedInput(w.week).value)).toEqual(weeksBefore);
  });

  it('is not offered to a seat without capacity:confirm', async () => {
    const noRole = { ...SUPPLIER, businessRoles: /** @type {const} */ (['supplier']) };
    renderWithProviders(<SupplierCapacity />, { identity: noRole, route: ROUTE });
    await screen.findByTestId('handoff-capacity-confirm');
    monthly();
    expect(screen.queryByTestId('capacity-copy-months')).toBeNull();
  });
});

describe('Save as draft', () => {
  it('is disabled with no edits, sends nothing, survives a reload, and Discard restores the submitted figures', async () => {
    const p = await open();
    const save = screen.getByTestId('capacity-save-draft');
    expect(save).toBeDisabled();

    const submittedA = allocatedInput(p.weeks[1].week).value;
    const submittedU = upsideInput(p.weeks[2].week).value;
    fireEvent.change(allocatedInput(p.weeks[1].week), { target: { value: '111111' } });
    fireEvent.change(upsideInput(p.weeks[2].week), { target: { value: '222' } });
    monthly();
    fireEvent.change(monthInputs('Allocated capacity')[0], { target: { value: '333' } });
    weekly();
    expect(save).toBeEnabled();
    const latestBefore = plan().latest?.id;
    const submissions = capacityStore.all().length;
    fireEvent.click(save);

    // Kept, not sent: no verb, the status line and "Last submitted" are unchanged.
    expect(screen.getByTestId('capacity-draft-banner')).toHaveTextContent(
      /Draft saved .+\. Not sent to PTI yet\./
    );
    expect(save).toBeDisabled();
    expect(capacityStore.all()).toHaveLength(submissions);
    expect(capacityMonthStore.all()).toHaveLength(0);
    expect(plan().latest?.id).toBe(latestBefore);

    // Reload: the same three values come back.
    cleanup();
    await open();
    expect(allocatedInput(p.weeks[1].week).value).toBe('111,111');
    expect(upsideInput(p.weeks[2].week).value).toBe('222');
    monthly();
    expect(monthInputs('Allocated capacity')[0].value).toBe('333');
    weekly();
    expect(screen.getByTestId('capacity-draft-banner')).toBeInTheDocument();
    expect(screen.queryByTestId('capacity-draft-newer')).toBeNull();

    fireEvent.click(screen.getByTestId('capacity-draft-discard'));
    expect(allocatedInput(p.weeks[1].week).value).toBe(submittedA);
    expect(upsideInput(p.weeks[2].week).value).toBe(submittedU);
    monthly();
    expect(monthInputs('Allocated capacity')[0].value).toBe('');
    expect(screen.queryByTestId('capacity-draft-banner')).toBeNull();
    expect(window.localStorage.getItem(`${CAPACITY_DRAFT_PREFIX}sup-007.pg-MG-20`)).toBeNull();
  });

  it('keeps an incomplete row too: validation runs only on Submit', async () => {
    const p = await open();
    fireEvent.change(allocatedInput(p.weeks[3].week), { target: { value: '' } });
    expect(screen.getByTestId('capacity-submit')).toBeDisabled();
    expect(screen.getByTestId('capacity-save-draft')).toBeEnabled();
    fireEvent.click(screen.getByTestId('capacity-save-draft'));
    cleanup();
    await open();
    expect(allocatedInput(p.weeks[3].week).value).toBe('');
  });

  it('is per supplier and planning group', async () => {
    const p = await open();
    fireEvent.change(allocatedInput(p.weeks[1].week), { target: { value: '4242' } });
    fireEvent.click(screen.getByTestId('capacity-save-draft'));
    cleanup();
    // Another group of the same supplier never sees it.
    const other = allCapacityPlans().find(
      (x) => x.supplierId === 'sup-007' && x.planningGroupId !== 'pg-MG-20'
    );
    if (!other) throw new Error('population: sup-007 has a second planning group');
    renderWithProviders(<SupplierCapacity />, {
      identity: SUPPLIER,
      route: `/supplier/capacity?group=${other.planningGroupId}`
    });
    await screen.findByLabelText(
      `Allocated capacity for the week of ${formatDate(other.weeks[0].week)}`
    );
    expect(screen.queryByTestId('capacity-draft-banner')).toBeNull();
  });

  it('a draft saved before a newer submission says so', async () => {
    const p = await open();
    fireEvent.change(allocatedInput(p.weeks[1].week), { target: { value: '5151' } });
    fireEvent.click(screen.getByTestId('capacity-save-draft'));
    const key = `${CAPACITY_DRAFT_PREFIX}sup-007.pg-MG-20`;
    const stored = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    window.localStorage.setItem(key, JSON.stringify({ ...stored, basedOn: 'an-older-submission' }));
    cleanup();
    await open();
    expect(screen.getByTestId('capacity-draft-newer')).toHaveTextContent(
      'This draft was saved before a newer submission. Review it before you submit.'
    );
  });

  it('an unreadable draft is said so and the submitted figures show', async () => {
    window.localStorage.setItem(`${CAPACITY_DRAFT_PREFIX}sup-007.pg-MG-20`, '{not json');
    const p = await open();
    expect(screen.getByTestId('capacity-draft-unreadable')).toBeInTheDocument();
    expect(allocatedInput(p.weeks[0].week).value).toBe(
      Number(p.weeks[0].entry?.allocated).toLocaleString('en-US')
    );
    expect(screen.queryByTestId('capacity-draft-banner')).toBeNull();
  });

  it('a successful Submit clears the draft', async () => {
    const p = await open();
    fireEvent.change(allocatedInput(p.weeks[1].week), { target: { value: '5150' } });
    fireEvent.click(screen.getByTestId('capacity-save-draft'));
    const key = `${CAPACITY_DRAFT_PREFIX}sup-007.pg-MG-20`;
    expect(window.localStorage.getItem(key)).not.toBeNull();
    const latestBefore = plan().latest?.id;
    fireEvent.click(screen.getByTestId('capacity-submit'));
    await waitFor(() => expect(plan().latest?.id).not.toBe(latestBefore));
    await waitFor(() => expect(window.localStorage.getItem(key)).toBeNull());
    expect(screen.queryByTestId('capacity-draft-banner')).toBeNull();
  });
});

describe('a seat without capacity:confirm', () => {
  it('sees the handoff notice and cannot submit, clear, save a draft or edit', async () => {
    const noRole = { ...SUPPLIER, businessRoles: /** @type {const} */ (['supplier']) };
    renderWithProviders(<SupplierCapacity />, { identity: noRole, route: ROUTE });
    const p = plan();
    const input = await screen.findByLabelText(
      `Allocated capacity for the week of ${formatDate(p.weeks[0].week)}`
    );
    expect(input).toBeDisabled();
    expect(screen.getByTestId('handoff-capacity-confirm')).toBeInTheDocument();
    for (const id of [
      'capacity-submit',
      'capacity-save-draft',
      'capacity-clear-allocated',
      'capacity-clear-upside',
      'capacity-copy-allocated',
      'capacity-copy-months',
      'capacity-clear-months-allocated',
      'capacity-clear-months-upside'
    ])
      expect(screen.queryByTestId(id)).toBeNull();
    monthly();
    await waitFor(() => expect(trailingHeaders().length).toBeGreaterThan(0));
    for (const m of [...monthInputs('Allocated capacity'), ...monthInputs('Additional capacity')])
      expect(m).toBeDisabled();
    expect(within(document.body).queryByTestId('capacity-month-entry')).toBeNull();
  });
});

describe('copy', () => {
  it('Save as draft is secondary and Confirm capacity is the primary action', async () => {
    await open();
    const save = screen.getByTestId('capacity-save-draft');
    const confirm = screen.getByTestId('capacity-submit');
    expect(confirm).toHaveTextContent('Confirm capacity');
    // Primary = action-blue outline (DP2-BUTTON-01); secondary is the quiet weight.
    expect(confirm.className).toContain('border-action');
    expect(save.className).not.toContain('border-action');
  });

  it('every new key exists in EN and ID', () => {
    for (const k of [
      'inv.capacity.clearAll',
      'inv.capacity.guide.todo',
      'inv.capacity.guide.next',
      'inv.capacity.guide.open',
      'inv.capacity.copyToAllMonths',
      'inv.capacity.copyToAllMonthsFor',
      'inv.capacity.copyToAllMonthsEmpty',
      'inv.capacity.clearAllFor',
      'inv.capacity.allocatedForMonth',
      'inv.capacity.upsideForMonth',
      'inv.capacity.saveDraft',
      'inv.capacity.submitHint',
      'inv.capacity.toast.submittedMonths',
      'inv.capacity.refusal.monthInvalid',
      'inv.capacity.refusal.monthNeedsCapacity',
      'inv.capacity.monthRefused',
      'inv.capacity.draft.saved',
      'inv.capacity.draft.discard',
      'inv.capacity.draft.newer',
      'inv.capacity.draft.unreadable',
      'inv.capacity.draft.refused'
    ]) {
      expect(inventoryCapacityEn).toHaveProperty([k]);
      expect(inventoryCapacityId).toHaveProperty([k]);
    }
    expect(weekGridEn).toHaveProperty(['weekGrid.monthlyReadOnlyMonths']);
    expect(weekGridId).toHaveProperty(['weekGrid.monthlyReadOnlyMonths']);
  });

  it('the page reads in Indonesian', async () => {
    await i18n.changeLanguage('id');
    try {
      renderWithProviders(<SupplierCapacity />, { identity: SUPPLIER, route: ROUTE });
      expect(await screen.findByTestId('capacity-clear-allocated')).toHaveTextContent(
        'Hapus semua'
      );
      expect(screen.getByTestId('capacity-save-draft')).toHaveTextContent('Simpan sebagai draf');
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});
