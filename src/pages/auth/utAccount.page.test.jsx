// User-test supplier accounts on screen: sign-in, sign-out, and what a signed-in
// account does not see. The account and its names are invented.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { SUPPLIER, renderWithProviders } from '@test/test-utils';
import { INVENTED_ACCOUNT } from '@test/utAccountFixture';
import { setUtMode } from '@lib/utMode';
import { setUtAccount } from '@lib/utAccount';
import i18n from '@lib/i18n';
import { UT_WORDING, applyUtWording } from '@lib/utWording';
import IdentityPanel from '@components/layout-v2/IdentityPanel';
import { mockDataService } from '@services/data/mock/mockDataService';
import { withUtNames } from '@services/data/mock/withUtNames';
import SupplierHome from '../../pages-v2/SupplierHome';
import SupplierForecasts from '../../pages-v2/SupplierForecasts';
import SupplierInventory from '../../pages-v2/SupplierInventory';
import SupplierCallOffs from '../../pages-v2/SupplierCallOffs';
import Login from './Login';

const { unlock, change } = vi.hoisted(() => ({ unlock: vi.fn(), change: vi.fn() }));
vi.mock('@lib/utAccount', async (importActual) => ({
  ...(await importActual()),
  unlockUtAccount: unlock,
  switchUtAccount: change
}));

beforeEach(() => {
  unlock.mockReset();
  change.mockReset().mockReturnValue(true);
});
afterEach(() => {
  setUtMode(false);
  setUtAccount(null);
});

const signIn = () => {
  setUtMode(true);
  renderWithProviders(<Login />, { route: '/login' });
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'invented' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'AAAAA-BBBBB' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
};

describe('sign-in with a supplier account', () => {
  it('opens the account the pair unlocks, on the supplier home', async () => {
    unlock.mockResolvedValue(INVENTED_ACCOUNT);
    signIn();
    await waitFor(() => expect(change).toHaveBeenCalledWith(INVENTED_ACCOUNT, '#/supplier/home'));
    expect(unlock).toHaveBeenCalledWith('invented', 'AAAAA-BBBBB');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a pair that unlocks nothing stays on the page and says so', async () => {
    unlock.mockResolvedValue(null);
    signIn();
    expect(await screen.findByRole('alert')).toHaveTextContent('not right');
    expect(change).not.toHaveBeenCalled();
  });

  it('says why when the browser refuses to keep the sign-in', async () => {
    unlock.mockResolvedValue(INVENTED_ACCOUNT);
    change.mockReturnValue(false);
    signIn();
    expect(await screen.findByRole('alert')).toHaveTextContent('does not allow');
  });
});

describe('sign-out', () => {
  it('is offered to an account, and returns to the sign-in page', async () => {
    setUtAccount(INVENTED_ACCOUNT);
    renderWithProviders(<IdentityPanel />, { identity: SUPPLIER });
    expect(screen.getByTestId('identity-avatar')).toHaveTextContent('IC');
    fireEvent.click(screen.getByTestId('identity-avatar'));
    fireEvent.click(await screen.findByTestId('ut-sign-out'));
    expect(change).toHaveBeenCalledWith(null, '#/login');
  });

  it('is not offered to any other seat', () => {
    renderWithProviders(<IdentityPanel />, { identity: SUPPLIER });
    fireEvent.click(screen.getByTestId('identity-avatar'));
    expect(screen.queryByTestId('ut-sign-out')).toBeNull();
  });
});

describe('the To do of an account', () => {
  it('leaves out the sample tenders and certificates, and keeps the rest', async () => {
    setUtAccount(INVENTED_ACCOUNT);
    renderWithProviders(<SupplierHome />, { identity: SUPPLIER, route: '/supplier/home' });
    expect(
      await screen.findByTestId('home-task-confirm-orders', {}, { timeout: 8000 })
    ).toBeTruthy();
    for (const id of ['rfq', 'certs', 'docs-requested'])
      expect(screen.queryByTestId(`home-task-${id}`)).toBeNull();
  });
});

describe('pages of an account', () => {
  // Some reads take sample records straight from their fixtures, not from the
  // service, so the pages themselves are checked as well as the reads.
  it.each([
    ['forecast responses', SupplierForecasts],
    ['stock', SupplierInventory],
    ['call-offs', SupplierCallOffs]
  ])(
    '%s shows the account’s material numbers and no sample one',
    async (_name, Page) => {
      const codes = Object.entries(INVENTED_ACCOUNT.materials);
      setUtAccount(INVENTED_ACCOUNT);
      renderWithProviders(<Page />, {
        identity: SUPPLIER,
        service: withUtNames(mockDataService, INVENTED_ACCOUNT)
      });
      await waitFor(
        () => expect(codes.some(([, m]) => document.body.textContent?.includes(m.code))).toBe(true),
        { timeout: 8000 }
      );
      for (const [sample] of codes) expect(document.body.textContent).not.toContain(sample);
    },
    15000
  );
});

it('PTI’s question names the account’s material, not a code (BL-496)', async () => {
  setUtAccount(INVENTED_ACCOUNT);
  renderWithProviders(<SupplierHome />, {
    identity: SUPPLIER,
    service: withUtNames(mockDataService, INVENTED_ACCOUNT)
  });
  const line = await screen.findByTestId('pti-ask-ask-0001', {}, { timeout: 8000 });
  const asked = INVENTED_ACCOUNT.materials['PK-PETB-8802'];
  expect(line).toHaveTextContent(asked?.name ?? 'missing');
  expect(line).not.toHaveTextContent(asked?.code ?? 'missing');
}, 15000);

describe('the wording of an account', () => {
  it('renames labels that exist, in both languages', () => {
    for (const [language, words] of Object.entries(UT_WORDING))
      for (const key of Object.keys(words))
        expect(i18n.getResourceBundle(language, 'translation')).toHaveProperty([key]);
    const before = i18n.t('inv.group.MG-20', { lng: 'en' });
    applyUtWording(i18n);
    expect(i18n.t('inv.group.MG-20', { lng: 'en' })).toBe('Raw material group 1');
    expect(i18n.t('inv.group.MG-20', { lng: 'id' })).toBe('Kelompok bahan baku 1');
    expect(before).not.toBe('Raw material group 1');
  });
});
