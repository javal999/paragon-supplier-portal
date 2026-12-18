// ─────────────────────────────────────────────────────────────────────────────
// UCX-P4 v2 (BL-365) — the supplier's one weekly page.
//
// The DONE WHEN lines this file proves:
//   · one confirmation per material each week, and a week-level confirmation
//     that carries ONLY the DA, the due POs and the Foresight periods
//     (UCX-D17) — no stock, feedstock or capacity item;
//   · a typed figure is written through the EXISTING stock verbs
//     (`t_inventorydeclaration_declare`, `t_feedstock_confirm`) and the week
//     through the existing DA confirmation (`t_daconfirmation_confirm`); the
//     page dispatches no other verb;
//   · a verb's refusal is rendered on its own row;
//   · "Last confirmed" per material and "Last changed" on capacity;
//   · the walk's control count, with 5 materials and 3 groups.
//
// Owner decision 2026-12-17 changes five things this file now proves:
//   · "Confirm the week" is ONE tap: it confirms every material still to
//     confirm from the figures on screen, then the week (changes UCX-D17's
//     reading that the week waited for per-material confirms);
//   · feedstock is OPTIONAL and no longer holds a material back;
//   · an Excel file confirms its materials, dated today, through the same verbs;
//   · a material can carry several production runs;
//   · "Save as draft" keeps unsaved edits in the browser and sends nothing.
//
// The DA view stays off (DRC-D10): the page never renders a published DA
// figure, and the pinning spec (`supplierDaView.bl204.test.js`) is untouched.
// ─────────────────────────────────────────────────────────────────────────────

import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import i18n from '@lib/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseWorkbook } from '@services/sdc/parseWorkbook';
import { writeWeeklyTemplate } from '@services/sdc/writeWeeklyTemplate';
import { weeklyDraftKey } from '@services/transitions/weeklyDraft';
import { renderWithProviders, SUPPLIER } from '@test/test-utils';
import { mockDataService } from '@services/data/mock/mockDataService';
import { daConfirmationStore } from '@services/data/mock/stores/daConfirmationStore';
import { demandAnticipationStore } from '@services/data/mock/stores/demandAnticipationStore';
import { inventoryDeclarationStore } from '@services/data/mock/stores/inventoryDeclarationStore';
import { feedstockConfirmationStore } from '@services/data/mock/stores/feedstockConfirmationStore';
import { SEEDED_SEAT_ROLES } from '@services/transitions/businessRoles';
import { SUPPLIER_DA_VIEW_ENABLED } from '@services/transitions/supplierDaView';
import { sdcClock } from '@services/sdc';
import { dayOf } from '@services/transitions/inventoryRules';
import { NO_PERSON } from '@context/noPerson';
import { formatDate } from '@lib/format';
import SupplierWeekly from './SupplierWeekly';
/** @import { CommandResult } from '@services/data/types' */

/** A failed dispatch with the two result fields every CommandResult carries.
 * @param {string} reason
 * @returns {CommandResult}
 */
const failedResult = (reason) =>
  /** @type {CommandResult} */ ({
    status: 'failed',
    reason,
    correlationId: 'test',
    transitionId: 'test'
  });

// The file reader and writer are the two IO seams; the page's logic is what runs.
vi.mock('@services/sdc/parseWorkbook', async (importOriginal) => ({
  ...(await importOriginal()),
  parseWorkbook: vi.fn()
}));
vi.mock('@services/sdc/writeWeeklyTemplate', () => ({
  writeWeeklyTemplate: vi.fn(async () => new Blob(['x']))
}));

const ROUTE = '/supplier/weekly';
const SUPPLIER_ID = SUPPLIER.supplierId ?? 'sup-007';

/** The supplier command scope, the same seat the page renders. */
const SCOPE = {
  personaType: /** @type {const} */ ('supplier'),
  supplierId: SUPPLIER_ID,
  supplierName: SUPPLIER.supplierName,
  businessRoles: SEEDED_SEAT_ROLES.supplier,
  actor: NO_PERSON
};

beforeEach(() => {
  localStorage.clear();
  vi.mocked(parseWorkbook).mockReset();
  sdcClock.reset();
  demandAnticipationStore.reset();
  daConfirmationStore.reset();
  inventoryDeclarationStore.reset();
  feedstockConfirmationStore.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Render and wait for the page's data. */
async function renderPage() {
  renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
  await screen.findByTestId('supplier-weekly');
}

/**
 * Seed one confirmed week through the REAL verbs, so `weeklyUpdateStatus` and
 * `feedstockCycleStatus` read what a confirmed week really writes.
 */
async function seedConfirmedWeek() {
  const positions = (await mockDataService.procurement.getInventory(SCOPE)).items;
  for (const p of positions) {
    await mockDataService.commands.dispatch(SCOPE, {
      transitionId: 't_inventorydeclaration_declare',
      entity: 'inventoryDeclaration',
      payload: {
        supplierId: SUPPLIER_ID,
        materialCode: p.materialCode,
        totalQty: p.supplierSoh ?? 100,
        channel: 'manual',
        inProductionQty: 0
      }
    });
    await mockDataService.commands.dispatch(SCOPE, {
      transitionId: 't_feedstock_confirm',
      entity: 'feedstockConfirmation',
      payload: {
        supplierId: SUPPLIER_ID,
        materialCode: p.materialCode,
        feedstockQty: 1000,
        confirmedOn: dayOf(sdcClock.now())
      }
    });
  }
}

/** @param {string} code */
const soh = (code) => /** @type {HTMLInputElement} */ (screen.getByTestId(`weekly-soh-${code}`));
/** @param {string} code */
const statusOf = (code) => screen.getByTestId(`weekly-status-${code}`).textContent;
/** @param {string} code @param {string} value */
const typeSoh = (code, value) => fireEvent.change(soh(code), { target: { value } });
const dispatchIds = (/** @type {{ mock: { calls: unknown[][] } }} */ spy) =>
  spy.mock.calls.map((c) => /** @type {{ transitionId: string }} */ (c[1]).transitionId);

describe('UCX-P4 · the page and its five materials', () => {
  it('lists one row per material with its figures and a per-material Confirm', async () => {
    await renderPage();
    for (const code of [
      '2000028400',
      'PK-CAPF-8820',
      'PK-PETB-8801',
      'PK-PETB-8802',
      'PK-PETB-8810'
    ]) {
      const row = screen.getByTestId(`weekly-row-${code}`);
      expect(within(row).getByTestId(`weekly-soh-${code}`)).toBeInTheDocument();
      expect(screen.getByTestId(`weekly-confirm-${code}`).textContent).toBe('Confirm');
    }
    expect(screen.getByTestId('weekly-feedstock-PK-PETB-8801')).toBeInTheDocument();
    expect(screen.getByText('Feedstock (optional)')).toBeInTheDocument();
    // Feedstock is optional, so the three materials whose stock is current count
    // as confirmed with NO feedstock on record.
    expect(screen.getByTestId('weekly-count').textContent).toContain('3 of 5');
  });

  it('a raw material reads "Raw material, no feedstock" and has no feedstock input', async () => {
    const real = mockDataService.procurement.getInventory.bind(mockDataService.procurement);
    vi.spyOn(mockDataService.procurement, 'getInventory').mockImplementation(
      async (scope, ...rest) => {
        const page = await real(scope, ...rest);
        return {
          ...page,
          items: page.items.map((p) =>
            p.materialCode === '2000028400'
              ? { ...p, materialType: /** @type {const} */ ('ROH') }
              : p
          )
        };
      }
    );
    await renderPage();
    expect(screen.queryByTestId('weekly-feedstock-2000028400')).toBeNull();
    expect(screen.getByTestId('weekly-row-2000028400').textContent).toContain(
      'Raw material, no feedstock'
    );
  });

  it('pre-fills the figures and shows Last confirmed per material', async () => {
    await renderPage();
    expect(soh('PK-PETB-8801').value).toBe('85,000');
    // BL-358 — two runs are on record: they collapse to their total.
    const toggle = screen.getByTestId('weekly-runs-toggle-PK-PETB-8801');
    expect(toggle.textContent).toContain('60,000');
    expect(toggle.textContent).toContain('2 productions, see');
    // A material that was declared today shows its date, never "Never".
    expect(screen.getByTestId('weekly-last-PK-PETB-8801').textContent).not.toBe('Never');
    expect(screen.getByTestId('weekly-last-PK-CAPF-8820').textContent).toBe('Never');
  });

  it('shows capacity status and Last changed for each group, and opens it', async () => {
    await renderPage();
    expect(screen.getByTestId('weekly-group-pg-MG-20')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-group-pg-MG-21')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-group-pg-walkthrough-sstp')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-changed-pg-MG-20').textContent).not.toBe('not yet');
    expect(screen.getByTestId('weekly-changed-pg-MG-21').textContent).toBe('not yet');
    for (const group of ['pg-MG-20', 'pg-MG-21', 'pg-walkthrough-sstp']) {
      const link = screen.getByTestId(`weekly-open-${group}`);
      expect(link.getAttribute('href')).toContain(`/supplier/capacity?group=${group}`);
    }
  });

  it('carries ONLY the DA, the due POs and the Foresight periods (UCX-D17)', async () => {
    await renderPage();
    const carry = screen.getByTestId('weekly-carry');
    expect(within(carry).getByTestId('weekly-carry-demandAnticipation')).toBeInTheDocument();
    expect(within(carry).getByTestId('weekly-carry-purchaseOrders')).toBeInTheDocument();
    expect(within(carry).getByTestId('weekly-carry-foresight')).toBeInTheDocument();
    for (const forbidden of ['stock', 'feedstock', 'capacity', 'inProduction']) {
      expect(within(carry).queryByTestId(`weekly-carry-${forbidden}`)).toBeNull();
    }
    expect(SUPPLIER_DA_VIEW_ENABLED).toBe(false);
    const table = screen.getByTestId('weekly-row-PK-PETB-8801').closest('table');
    if (table === null) throw new Error('the row is not inside a table');
    const heads = within(/** @type {HTMLElement} */ (table))
      .getAllByRole('columnheader')
      .map((h) => h.textContent ?? '');
    expect(heads.join(' ')).not.toMatch(/published|demand/i);
  });
});

describe('Weekly confirmation · the layout (change 1)', () => {
  it('puts Download template and Upload file on the title line, and the card actions on the card header', async () => {
    await renderPage();
    const title = screen.getByRole('heading', { level: 1, name: 'Weekly confirmation' });
    const titleLine = title.parentElement;
    expect(titleLine).toContainElement(screen.getByTestId('weekly-download'));
    expect(titleLine).toContainElement(screen.getByTestId('weekly-upload-open'));
    expect(screen.getByTestId('weekly-download').textContent).toBe('Download template');
    expect(screen.getByTestId('weekly-upload-open').textContent).toBe('Upload file');
    expect(
      screen.getByText(
        'Check your materials, change what is different, then confirm the week in one tap.'
      )
    ).toBeInTheDocument();
    const cardTitle = screen.getByRole('heading', { level: 2, name: 'Stock and feedstock' });
    const header = cardTitle.parentElement;
    expect(header).toContainElement(screen.getByTestId('weekly-count'));
    expect(header).toContainElement(screen.getByTestId('weekly-save-draft'));
    expect(header).toContainElement(screen.getByTestId('weekly-confirm-week'));
    // ONE week button on the page, and no copy that says to confirm each first.
    expect(document.querySelectorAll('[data-testid="weekly-confirm-week"]')).toHaveLength(1);
    expect(screen.queryByText(/Confirm each material/i)).toBeNull();
  });

  it('never reads "Confirm the new figures", whatever the row state', async () => {
    await renderPage();
    typeSoh('PK-PETB-8801', '90000');
    expect(statusOf('PK-PETB-8801')).toContain('Changed');
    expect(screen.getByTestId('weekly-confirm-PK-PETB-8801').textContent).toBe('Confirm');
    expect(document.body.textContent).not.toContain('Confirm the new figures');
  });
});

describe('UCX-P4 · the write path is the existing verbs', () => {
  it('Confirm writes the stock declaration and the feedstock, keeping both runs', async () => {
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    await renderPage();
    fireEvent.change(screen.getByTestId('weekly-feedstock-PK-PETB-8801'), {
      target: { value: '12000' }
    });
    fireEvent.click(screen.getByTestId('weekly-confirm-PK-PETB-8801'));
    await waitFor(() => expect(statusOf('PK-PETB-8801')).toContain('Confirmed'));
    expect(dispatchIds(dispatch)).toEqual([
      't_inventorydeclaration_declare',
      't_feedstock_confirm'
    ]);
    const declaration = inventoryDeclarationStore.latestFor(SUPPLIER_ID, 'PK-PETB-8801');
    expect(declaration?.totalQty).toBe(85000);
    expect(declaration?.inProductionQty).toBe(60000);
    expect(declaration?.inProductionRuns).toHaveLength(2);
    const feed = feedstockConfirmationStore
      .all()
      .filter((r) => r.supplierId === SUPPLIER_ID && r.materialCode === 'PK-PETB-8801')
      .pop();
    expect(feed?.feedstockQty).toBe(12000);
    // The button is disabled once the material is confirmed.
    expect(screen.getByTestId('weekly-confirm-PK-PETB-8801')).toBeDisabled();
  });

  it('feedstock is OPTIONAL: a blank feedstock confirms the material and sends no feedstock', async () => {
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    await renderPage();
    expect(
      /** @type {HTMLInputElement} */ (screen.getByTestId('weekly-feedstock-PK-PETB-8810')).value
    ).toBe('');
    fireEvent.click(screen.getByTestId('weekly-confirm-PK-PETB-8810'));
    await waitFor(() => expect(statusOf('PK-PETB-8810')).toContain('Confirmed'));
    expect(dispatchIds(dispatch)).toEqual(['t_inventorydeclaration_declare']);
    await waitFor(() => expect(screen.getByTestId('weekly-count').textContent).toContain('4 of 5'));
  });

  it('a refusal from the stock verb shows on its own row', async () => {
    vi.spyOn(mockDataService.commands, 'dispatch').mockResolvedValueOnce(
      failedResult('SCOPE_DENIED')
    );
    await renderPage();
    fireEvent.click(screen.getByTestId('weekly-confirm-PK-PETB-8810'));
    const refusal = await screen.findByTestId('weekly-refusal-PK-PETB-8810');
    expect(refusal.textContent).toContain('SCOPE_DENIED');
  });

  it('a refusal from the feedstock verb shows on its own row', async () => {
    const real = mockDataService.commands.dispatch;
    vi.spyOn(mockDataService.commands, 'dispatch').mockImplementation(async (scope, input, c) =>
      input.transitionId === 't_feedstock_confirm'
        ? failedResult('QTY_INVALID')
        : real.call(mockDataService.commands, scope, input, c)
    );
    await renderPage();
    fireEvent.change(screen.getByTestId('weekly-feedstock-PK-PETB-8801'), {
      target: { value: '12000' }
    });
    fireEvent.click(screen.getByTestId('weekly-confirm-PK-PETB-8801'));
    const refusal = await screen.findByTestId('weekly-refusal-PK-PETB-8801');
    expect(refusal.textContent).toContain('quantity');
  });
});

describe('Weekly confirmation · several production runs (change 4)', () => {
  it('collapses two runs to a total, opens to one editable line each, and a third is written', async () => {
    await renderPage();
    fireEvent.click(screen.getByTestId('weekly-runs-toggle-PK-PETB-8801'));
    expect(screen.getByTestId('weekly-runs-toggle-PK-PETB-8801').textContent).toContain(
      '2 productions, hide'
    );
    const q0 = /** @type {HTMLInputElement} */ (
      screen.getByTestId('weekly-run-qty-PK-PETB-8801-0')
    );
    const q1 = /** @type {HTMLInputElement} */ (
      screen.getByTestId('weekly-run-qty-PK-PETB-8801-1')
    );
    expect(Number(q0.value.replace(/,/g, '')) + Number(q1.value.replace(/,/g, ''))).toBe(60000);
    expect(
      /** @type {HTMLInputElement} */ (screen.getByTestId('weekly-run-date-PK-PETB-8801-0')).value
    ).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    fireEvent.click(screen.getByTestId('weekly-run-add-PK-PETB-8801'));
    fireEvent.change(screen.getByTestId('weekly-run-qty-PK-PETB-8801-2'), {
      target: { value: '5000' }
    });
    fireEvent.change(screen.getByTestId('weekly-run-date-PK-PETB-8801-2'), {
      target: { value: '2027-01-15' }
    });
    // The total follows the runs, and the row is Changed.
    expect(screen.getByTestId('weekly-runs-toggle-PK-PETB-8801').textContent).toContain('65,000');
    expect(statusOf('PK-PETB-8801')).toContain('Changed');
    fireEvent.click(screen.getByTestId('weekly-confirm-PK-PETB-8801'));
    await waitFor(() => expect(statusOf('PK-PETB-8801')).toContain('Confirmed'));
    const declaration = inventoryDeclarationStore.latestFor(SUPPLIER_ID, 'PK-PETB-8801');
    expect(declaration?.inProductionQty).toBe(65000);
    expect(declaration?.inProductionRuns).toHaveLength(3);
    expect(declaration?.inProductionRuns?.[2]).toEqual({
      quantity: 5000,
      completionDate: '2027-01-15'
    });
  });

  it('shows "+ Add production" for none and one line plus "+ Add another production" for one', async () => {
    await renderPage();
    fireEvent.click(screen.getByTestId('weekly-runs-toggle-PK-PETB-8801'));
    fireEvent.click(screen.getByTestId('weekly-run-remove-PK-PETB-8801-1'));
    // One run: a quantity, a date and a remove icon on one line, then the add link.
    expect(screen.getByTestId('weekly-production-PK-PETB-8801').tagName).toBe('INPUT');
    expect(screen.getByTestId('weekly-completion-PK-PETB-8801').tagName).toBe('INPUT');
    expect(screen.getByTestId('weekly-run-add-PK-PETB-8801').textContent).toBe(
      '+ Add another production'
    );
    fireEvent.click(screen.getByTestId('weekly-run-remove-PK-PETB-8801-0'));
    expect(screen.getByTestId('weekly-run-add-PK-PETB-8801').textContent).toBe('+ Add production');
    expect(screen.queryByTestId('weekly-production-PK-PETB-8801')).toBeNull();
  });
});

describe('UCX-P4 · Confirm the week (change 2: one tap)', () => {
  it('with nothing confirmed and valid figures, ONE tap confirms every material and the week', async () => {
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    await renderPage();
    // CAPF-8820 has no stock figure on record: type it, then ONE tap.
    typeSoh('PK-CAPF-8820', '9000');
    expect(screen.getByTestId('weekly-confirm-week')).not.toBeDisabled();
    fireEvent.click(screen.getByTestId('weekly-confirm-week'));
    await screen.findByTestId('weekly-week-done');
    expect(screen.getByTestId('weekly-week-done').textContent).toContain('Week 36 confirmed');
    const ids = dispatchIds(dispatch);
    // Only the two materials still to confirm are written; the three current ones are not.
    expect(ids.filter((id) => id === 't_inventorydeclaration_declare')).toHaveLength(2);
    expect(ids[ids.length - 1]).toBe('t_daconfirmation_confirm');
    expect(ids.filter((id) => id === 't_daconfirmation_confirm')).toHaveLength(1);
    await waitFor(() => expect(screen.getByTestId('weekly-count').textContent).toContain('5 of 5'));
    // After the week: the button is disabled and says so.
    const button = screen.getByTestId('weekly-confirm-week');
    expect(button).toBeDisabled();
    expect(button.textContent).toBe('Confirm weekly data');
    const input =
      /** @type {{ payload: { week: string; publicationId: string; soh: { materialCode: string; soh: number }[] } }} */ (
        /** @type {unknown} */ (dispatch.mock.calls[dispatch.mock.calls.length - 1]?.[1])
      );
    expect(input.payload.week).toBe('2026-08-31');
    expect(input.payload.publicationId).toBe('dap-0001');
    expect(input.payload.soh.map((s) => s.materialCode).sort()).toEqual([
      '2000028400',
      'PK-PETB-8801',
      'PK-PETB-8802'
    ]);
  });

  it('writes the figures SHOWN, so an edit typed before the tap is what is confirmed', async () => {
    await renderPage();
    typeSoh('PK-CAPF-8820', '9000');
    typeSoh('PK-PETB-8802', '23000');
    fireEvent.click(screen.getByTestId('weekly-confirm-week'));
    await screen.findByTestId('weekly-week-done');
    expect(inventoryDeclarationStore.latestFor(SUPPLIER_ID, 'PK-CAPF-8820')?.totalQty).toBe(9000);
    expect(inventoryDeclarationStore.latestFor(SUPPLIER_ID, 'PK-PETB-8802')?.totalQty).toBe(23000);
    const record = daConfirmationStore.all().find((r) => r.supplierId === SUPPLIER_ID);
    expect(record?.soh.find((l) => l.materialCode === 'PK-PETB-8802')?.soh).toBe(23000);
  });

  it('with one invalid row, saves NOTHING, marks the field and names the row', async () => {
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    await renderPage();
    typeSoh('PK-PETB-8802', '');
    fireEvent.click(screen.getByTestId('weekly-confirm-week'));
    const message = await screen.findByTestId('weekly-message');
    expect(message.textContent).toContain('Nothing was confirmed. Fix these first:');
    expect(message.textContent).toContain('PK-PETB-8802: stock on hand is empty or below 0');
    expect(dispatch).not.toHaveBeenCalled();
    expect(soh('PK-PETB-8802')).toHaveAttribute('aria-invalid', 'true');
    // Close dismisses it.
    fireEvent.click(screen.getByTestId('weekly-message-close'));
    expect(screen.queryByTestId('weekly-message')).toBeNull();
  });

  it('a refusal partway shows on its row, leaves the week open and keeps the rest confirmed', async () => {
    const real = mockDataService.commands.dispatch;
    let refuse = true;
    const dispatch = vi
      .spyOn(mockDataService.commands, 'dispatch')
      .mockImplementation(async (scope, input, c) =>
        refuse &&
        input.transitionId === 't_inventorydeclaration_declare' &&
        /** @type {{ payload: { materialCode: string } }} */ (/** @type {unknown} */ (input))
          .payload.materialCode === 'PK-CAPF-8820'
          ? failedResult('SCOPE_DENIED')
          : real.call(mockDataService.commands, scope, input, c)
      );
    await renderPage();
    typeSoh('PK-CAPF-8820', '9000');
    fireEvent.click(screen.getByTestId('weekly-confirm-week'));
    const refusal = await screen.findByTestId('weekly-refusal-PK-CAPF-8820');
    expect(refusal.textContent).toContain('SCOPE_DENIED');
    expect(screen.getByTestId('weekly-message-partial').textContent).toContain(
      '1 confirmed, 1 refused'
    );
    expect(dispatchIds(dispatch)).not.toContain('t_daconfirmation_confirm');
    expect(screen.queryByTestId('weekly-week-done')).toBeNull();
    await waitFor(() => expect(statusOf('PK-PETB-8810')).toContain('Confirmed'));
    // A second tap finishes the rest.
    refuse = false;
    dispatch.mockClear();
    fireEvent.click(screen.getByTestId('weekly-confirm-week'));
    await screen.findByTestId('weekly-week-done');
    expect(
      dispatchIds(dispatch).filter((id) => id === 't_inventorydeclaration_declare')
    ).toHaveLength(1);
  });

  it('with every material already confirmed, writes only the DA confirmation', async () => {
    await seedConfirmedWeek();
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    await renderPage();
    expect(screen.getByTestId('weekly-count').textContent).toContain('5 of 5');
    fireEvent.click(screen.getByTestId('weekly-confirm-week'));
    await screen.findByTestId('weekly-week-done');
    expect(dispatchIds(dispatch)).toEqual(['t_daconfirmation_confirm']);
    const record = daConfirmationStore
      .all()
      .find((r) => r.supplierId === SUPPLIER_ID && r.week === '2026-08-31');
    expect(record?.publicationId).toBe('dap-0001');
    for (const line of record?.soh ?? []) expect(typeof line.soh).toBe('number');
  });

  it('shows the DA confirmation’s refusal in the message banner', async () => {
    await seedConfirmedWeek();
    vi.spyOn(mockDataService.commands, 'dispatch').mockResolvedValueOnce(
      failedResult('NO_PUBLICATION')
    );
    await renderPage();
    fireEvent.click(screen.getByTestId('weekly-confirm-week'));
    const refusal = await screen.findByTestId('weekly-week-refusal');
    expect(refusal.textContent).toContain('NO_PUBLICATION');
    expect(screen.queryByTestId('weekly-week-done')).toBeNull();
    expect(screen.getByTestId('weekly-confirm-week')).not.toBeDisabled();
  });
});

describe('Weekly confirmation · a seat without the permission (criterion 8)', () => {
  it('gets neither a working week button nor a working upload, and reads the wait', async () => {
    // A supplier seat holding none of the stock, feedstock or DA verbs.
    renderWithProviders(<SupplierWeekly />, {
      identity: { ...SUPPLIER, businessRoles: [] },
      route: ROUTE
    });
    await screen.findByTestId('supplier-weekly');
    expect(screen.getByTestId('weekly-confirm-week')).toBeDisabled();
    expect(screen.getByTestId('weekly-upload-open')).toBeDisabled();
    expect(screen.getByTestId('handoff-weekly-stock')).toBeInTheDocument();
    expect(screen.getByTestId('handoff-weekly-da')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-confirm-PK-PETB-8801')).toBeDisabled();
  });
});

describe('Weekly confirmation · Save as draft (change 5)', () => {
  const DRAFT_KEY = weeklyDraftKey(SUPPLIER_ID, '2026-08-31');

  it('is off with no unsaved edit, and saves three edits that survive a reload, sending nothing', async () => {
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    const first = renderWithProviders(<SupplierWeekly />, { identity: SUPPLIER, route: ROUTE });
    await screen.findByTestId('supplier-weekly');
    expect(screen.getByTestId('weekly-save-draft')).toBeDisabled();
    const lastBefore = screen.getByTestId('weekly-last-PK-PETB-8801').textContent;
    typeSoh('PK-PETB-8801', '81000');
    typeSoh('PK-PETB-8802', '');
    typeSoh('PK-CAPF-8820', '777');
    expect(screen.getByTestId('weekly-save-draft')).not.toBeDisabled();
    fireEvent.click(screen.getByTestId('weekly-save-draft'));
    // Incomplete rows are saved too; validation runs only on confirm.
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}').rows['PK-PETB-8802'].soh).toBe('');
    expect(statusOf('PK-PETB-8801')).toContain('Draft');
    expect(screen.getByTestId('weekly-draft-line').textContent).toContain(
      'Not sent to Paragon yet.'
    );
    expect(screen.getByTestId('weekly-save-draft')).toBeDisabled();
    expect(dispatch).not.toHaveBeenCalled();
    first.unmount();

    // A reload: the same three edits, marked Draft; nothing confirmed, dates unchanged.
    await renderPage();
    expect(soh('PK-PETB-8801').value).toBe('81,000');
    expect(soh('PK-PETB-8802').value).toBe('');
    expect(soh('PK-CAPF-8820').value).toBe('777');
    for (const code of ['PK-PETB-8801', 'PK-PETB-8802', 'PK-CAPF-8820'])
      expect(statusOf(code)).toContain('Draft');
    expect(statusOf('PK-PETB-8810')).not.toContain('Draft');
    expect(screen.getByTestId('weekly-count').textContent).toContain('3 of 5');
    expect(screen.getByTestId('weekly-last-PK-PETB-8801').textContent).toBe(lastBefore);
    expect(dispatch).not.toHaveBeenCalled();
    // Editing a drafted row makes it Changed again.
    typeSoh('PK-PETB-8801', '82000');
    expect(statusOf('PK-PETB-8801')).toContain('Changed');
  });

  it('never shows one supplier’s or one week’s draft to another', async () => {
    const row = { soh: '1', feedstock: '', runs: [] };
    const stored = JSON.stringify({
      savedAt: '2026-12-17T07:05:00.000Z',
      rows: { 'PK-PETB-8801': row }
    });
    localStorage.setItem(weeklyDraftKey('sup-other', '2026-08-31'), stored);
    localStorage.setItem(weeklyDraftKey(SUPPLIER_ID, '2026-08-24'), stored);
    await renderPage();
    expect(soh('PK-PETB-8801').value).toBe('85,000');
    expect(screen.queryByTestId('weekly-draft-line')).toBeNull();
  });

  it('Discard draft restores the last confirmed figures', async () => {
    await renderPage();
    typeSoh('PK-PETB-8801', '81000');
    fireEvent.click(screen.getByTestId('weekly-save-draft'));
    fireEvent.click(screen.getByTestId('weekly-draft-discard'));
    expect(soh('PK-PETB-8801').value).toBe('85,000');
    expect(statusOf('PK-PETB-8801')).not.toContain('Draft');
    expect(screen.queryByTestId('weekly-draft-line')).toBeNull();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('a material leaves the draft once it is confirmed, and the others stay', async () => {
    await renderPage();
    typeSoh('PK-PETB-8801', '81000');
    typeSoh('PK-PETB-8802', '23000');
    fireEvent.click(screen.getByTestId('weekly-save-draft'));
    fireEvent.click(screen.getByTestId('weekly-confirm-PK-PETB-8801'));
    await waitFor(() => expect(statusOf('PK-PETB-8801')).toContain('Confirmed'));
    const rows = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}').rows;
    expect(Object.keys(rows)).toEqual(['PK-PETB-8802']);
    expect(statusOf('PK-PETB-8802')).toContain('Draft');
  });

  it('says so when the stored draft cannot be read, and shows the last confirmed figures', async () => {
    localStorage.setItem(DRAFT_KEY, '{not json');
    await renderPage();
    expect(screen.getByTestId('weekly-draft-unreadable').textContent).toContain(
      'could not be read'
    );
    expect(soh('PK-PETB-8801').value).toBe('85,000');
  });
});

describe('Weekly confirmation · the Excel template and upload (change 3)', () => {
  const HEADERS = [
    'Material code',
    'Description',
    'Stock on hand',
    'In production qty',
    'Production date (YYYY-MM-DD)',
    'Feedstock (optional)'
  ];
  /** @param {Record<string, string>[]} rows */
  const book = (rows) => ({
    ok: /** @type {const} */ (true),
    sheets: ['Weekly confirmation'],
    activeSheet: 'Weekly confirmation',
    headers: HEADERS,
    rows
  });
  /**
   * @param {string} code
   * @param {string} stock
   * @param {string} qty
   * @param {string} date
   * @param {string} feed
   */
  const line = (code, stock, qty, date, feed) => ({
    [HEADERS[0]]: code,
    [HEADERS[1]]: '',
    [HEADERS[2]]: stock,
    [HEADERS[3]]: qty,
    [HEADERS[4]]: date,
    [HEADERS[5]]: feed
  });
  const upload = (/** @type {string} */ name = 'weekly-confirmation-W36.xlsx') => {
    fireEvent.click(screen.getByTestId('weekly-upload-open'));
    fireEvent.change(screen.getByTestId('weekly-upload-file'), {
      target: { files: [new File(['x'], name)] }
    });
  };

  it('Download template writes one row per material, one more per extra run, in the page language', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    await renderPage();
    fireEvent.click(screen.getByTestId('weekly-download'));
    await waitFor(() => expect(writeWeeklyTemplate).toHaveBeenCalled());
    const file = vi.mocked(writeWeeklyTemplate).mock.calls[0][0];
    expect(file.headers).toEqual(HEADERS);
    const codes = file.rows.map((r) => r[0]);
    for (const code of [
      '2000028400',
      'PK-CAPF-8820',
      'PK-PETB-8801',
      'PK-PETB-8802',
      'PK-PETB-8810'
    ])
      expect(codes).toContain(code);
    // 8801 has two runs: its second row carries only the run (no stock, no feedstock).
    const rows8801 = file.rows.filter((r) => r[0] === 'PK-PETB-8801');
    expect(rows8801).toHaveLength(2);
    expect(rows8801[0][2]).toBe(85000);
    expect(rows8801[1][2]).toBe('');
    expect(file.rows.find((r) => r[0] === '2000028400')?.[1]).not.toBe('');
    expect(file.instructionLines.join(' ')).toContain('same material code');
  });

  it('confirms the materials in the file dated today, and does NOT confirm the week', async () => {
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    vi.mocked(parseWorkbook).mockResolvedValue(
      book([
        line('PK-PETB-8801', '70000', '20000', '2026-12-22', ''),
        line('PK-PETB-8801', '', '15000', '2027-01-05', ''),
        line('PK-PETB-8810', '', '', '', '')
      ])
    );
    await renderPage();
    upload();
    const result = await screen.findByTestId('weekly-upload-result');
    expect(result.textContent).toContain('1 material confirmed from your file, dated today');
    expect(result.textContent).toContain(
      'Row 4, PK-PETB-8810 was not saved: stock on hand is empty.'
    );
    expect(dispatchIds(dispatch)).toEqual(['t_inventorydeclaration_declare']);
    expect(screen.queryByTestId('weekly-week-done')).toBeNull();
    const declaration = inventoryDeclarationStore.latestFor(SUPPLIER_ID, 'PK-PETB-8801');
    expect(declaration?.totalQty).toBe(70000);
    expect(declaration?.inProductionRuns).toEqual([
      { quantity: 20000, completionDate: '2026-12-22' },
      { quantity: 15000, completionDate: '2027-01-05' }
    ]);
    await waitFor(() => expect(statusOf('PK-PETB-8801')).toContain('Confirmed'));
    expect(screen.getByTestId('weekly-last-PK-PETB-8801').textContent).toBe(
      formatDate(dayOf(sdcClock.now()))
    );
    // Criterion 7: the sum is in the table, expanding shows both runs.
    expect(screen.getByTestId('weekly-runs-toggle-PK-PETB-8801').textContent).toContain('35,000');
    fireEvent.click(screen.getByTestId('weekly-runs-toggle-PK-PETB-8801'));
    expect(
      /** @type {HTMLInputElement} */ (screen.getByTestId('weekly-run-date-PK-PETB-8801-1')).value
    ).toBe('2027-01-05');
    // The panel closed; the refused material stays to confirm.
    expect(screen.queryByTestId('weekly-upload-panel')).toBeNull();
    expect(statusOf('PK-PETB-8810')).toContain('To confirm');
  });

  it('a blank feedstock cell leaves the feedstock on record unchanged, a filled one confirms it', async () => {
    const dispatch = vi.spyOn(mockDataService.commands, 'dispatch');
    vi.mocked(parseWorkbook).mockResolvedValue(
      book([
        line('PK-PETB-8801', '70000', '', '', ''),
        line('PK-PETB-8802', '23000', '', '', '4500')
      ])
    );
    await renderPage();
    const before = feedstockConfirmationStore.all().length;
    upload();
    await screen.findByTestId('weekly-upload-result');
    expect(dispatchIds(dispatch).filter((id) => id === 't_feedstock_confirm')).toHaveLength(1);
    expect(feedstockConfirmationStore.all().length).toBe(before + 1);
    expect(
      feedstockConfirmationStore
        .all()
        .some((r) => r.materialCode === 'PK-PETB-8802' && r.feedstockQty === 4500)
    ).toBe(true);
  });

  it('refuses a file that is not .xlsx, and a file that cannot be read', async () => {
    vi.mocked(parseWorkbook).mockResolvedValue({ ok: false, reason: 'NOT_A_WORKBOOK' });
    await renderPage();
    upload('stock.csv');
    expect((await screen.findByTestId('weekly-upload-error')).textContent).toContain('.xlsx');
    expect(parseWorkbook).not.toHaveBeenCalled();
    fireEvent.change(screen.getByTestId('weekly-upload-file'), {
      target: { files: [new File(['x'], 'broken.xlsx')] }
    });
    await waitFor(() =>
      expect(screen.getByTestId('weekly-upload-error').textContent).toContain('could not be read')
    );
  });

  it('accepts a file dropped on the panel', async () => {
    vi.mocked(parseWorkbook).mockResolvedValue(book([line('PK-PETB-8810', '1000', '', '', '')]));
    await renderPage();
    fireEvent.click(screen.getByTestId('weekly-upload-open'));
    fireEvent.drop(screen.getByTestId('weekly-upload-panel'), {
      dataTransfer: { files: [new File(['x'], 'w.xlsx')] }
    });
    expect((await screen.findByTestId('weekly-upload-result')).textContent).toContain(
      '1 material confirmed'
    );
  });
});

describe('Quantity fields show a thousands separator', () => {
  it('groups as it is typed, in English and in Indonesian, and keeps the plain figure underneath', async () => {
    renderPage();
    const field = /** @type {HTMLInputElement} */ (
      await screen.findByTestId('weekly-soh-PK-PETB-8801')
    );
    fireEvent.change(field, { target: { value: '1234567' } });
    expect(field.value).toBe('1,234,567');
    fireEvent.change(field, { target: { value: '12,345.5' } });
    expect(field.value).toBe('12,345.5');
    fireEvent.change(field, { target: { value: '12x' } });
    expect(field.value).toBe('12,345.5');
    await i18n.changeLanguage('id');
    await waitFor(() => expect(soh('PK-PETB-8801').value).toBe('12.345,5'));
    await i18n.changeLanguage('en');
  });
});
