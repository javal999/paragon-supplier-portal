import { screen, fireEvent, waitFor, within } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { renderWithProviders } from '@test/test-utils';
import { mockDataService } from '@services/data/mock/mockDataService';
import { withChaos } from '@services/data/mock/withChaos';
/** @import { IDataService } from '@services/data/types' */
import BuyerOrders from './BuyerOrders';

const alwaysFails = withChaos(mockDataService, { minMs: 0, maxMs: 0, failureRate: 1 });
const alwaysPending = withChaos(mockDataService, { minMs: 1e7, maxMs: 1e7, failureRate: 0 });

// POs are supplier-scoped (not a buyer-only aggregate), so the empty state is
// reached by an empty result, not a persona. Override just getPurchaseOrders to
// return [] while delegating every other procurement method to the real mock.
/** @type {IDataService} */
const noOrders = {
  ...mockDataService,
  procurement: new Proxy(mockDataService.procurement, {
    get(target, prop, receiver) {
      if (prop === 'getPurchaseOrders') return async () => ({ items: [] });
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  })
};

const LocationProbe = () => {
  const location = useLocation();
  return <span data-testid="loc-search">{location.search}</span>;
};

describe('BuyerOrders — the supplier filter (DRF-12)', () => {
  it('narrows the rows to one supplier and keeps the choice in the address', async () => {
    renderWithProviders(
      <>
        <BuyerOrders />
        <LocationProbe />
      </>,
      { route: '/buyer/orders?view=list' }
    );
    const select = await screen.findByTestId('buyer-orders-supplier-filter');
    const names = [...select.querySelectorAll('option')]
      .map((o) => /** @type {HTMLOptionElement} */ (o).value)
      .filter(Boolean);
    expect(names.length).toBeGreaterThan(1);
    const name = names[0];
    fireEvent.change(select, { target: { value: name } });
    await waitFor(() => expect(select).toHaveValue(name));
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toHaveTextContent(name);
    const search = screen.getByTestId('loc-search').textContent ?? '';
    expect(new URLSearchParams(search).get('supplier')).toBe(name);
  });
});

describe('BuyerOrders — four honest states', () => {
  it('data: renders the PO workspace with wired reads', async () => {
    renderWithProviders(<BuyerOrders />, { route: '/buyer/orders?view=list' });
    // The KPI strip only renders in the data branch — proof the read resolved.
    expect(await screen.findByText('Total Open POs')).toBeInTheDocument();
  });

  it('loading: shows LoadingState while the read is pending', () => {
    renderWithProviders(<BuyerOrders />, {
      service: alwaysPending,
      route: '/buyer/orders?view=list'
    });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByText('Total Open POs')).not.toBeInTheDocument();
  });

  it('error: shows ErrorState when the read throws', async () => {
    renderWithProviders(<BuyerOrders />, {
      service: alwaysFails,
      route: '/buyer/orders?view=list'
    });
    expect(await screen.findByText('Unable to load this page')).toBeInTheDocument();
  });

  it('empty: shows EmptyState when there are no purchase orders', async () => {
    renderWithProviders(<BuyerOrders />, { service: noOrders, route: '/buyer/orders?view=list' });
    expect(await screen.findByText('No purchase orders yet')).toBeInTheDocument();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// WHO ACTS NEXT — the buyer's half of the same silence, and the TERMINAL
// control beside it.
//
// ⚠️ **THE TERMINAL ASSERTION IS NOT PADDING.** A line that names a waiter over
// a CLOSED document is the same defect as the silence, pointed forward: it tells
// a reader to expect something that will never come. `ended` renders nothing,
// and this is what proves the arm is wired rather than merely declared.
// ─────────────────────────────────────────────────────────────────────────────
describe('BuyerOrders — who acts next', () => {
  // ⚠️ PREMISE CHANGED BY REQ-E07-05 and BL-475: a Confirmed PO still waits on
  // the supplier's shipping notice, but Procurement also holds its own verb on
  // it — switching the delivery route to one delivery (`t_po_switch_delivery_route`)
  // — so a buyer seat holding `po:review-response` reads `mine`. The S/4HANA
  // wait moved to Delivered (PO-2025-00101), where every exit is still an
  // S/4HANA fact.
  it('a PO in Confirmed is the buyer’s own move (switch delivery route) as well as the supplier’s', async () => {
    renderWithProviders(<BuyerOrders />, { route: '/buyer/orders?view=list' });
    fireEvent.click(await screen.findByText('PO-2025-00102'));
    const line = await screen.findByTestId('next-act-buyer-po');
    expect(line).toHaveAttribute('data-next-act', 'mine');
  });

  it('a PO in Delivered names S/4HANA to the buyer — the wait is SAP’s, not the supplier’s', async () => {
    renderWithProviders(<BuyerOrders />, { route: '/buyer/orders?view=list' });
    fireEvent.click(await screen.findByText('PO-2025-00101'));
    const line = await screen.findByTestId('next-act-buyer-po');
    expect(line).toHaveAttribute('data-next-act', 'external');
    expect(line).toHaveTextContent('Awaiting S/4HANA');
  });

  it('⚠️ a CLOSED PO says NOTHING — an ended document has nobody acting next', async () => {
    renderWithProviders(<BuyerOrders />, { route: '/buyer/orders?view=list' });
    fireEvent.click(await screen.findByText('PO-2025-00111'));
    // The drawer is open on a terminal document…
    expect(await screen.findByText('PO-2025-00111')).toBeInTheDocument();
    // …and the line is absent, not merely empty.
    expect(screen.queryByTestId('next-act-buyer-po')).toBeNull();
  });
});
