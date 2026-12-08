import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@lib/i18n';
import { setWorkKept } from '@lib/utMode';
import SampleDataBadge from './SampleDataBadge';

// The hint must match what a reload does. Only a supplier user-test load that
// saves the participant's work may say changes are kept.
const renderBadge = () =>
  render(
    <I18nextProvider i18n={i18n}>
      <SampleDataBadge />
    </I18nextProvider>
  );

describe('SampleDataBadge', () => {
  afterEach(() => setWorkKept(false));

  it('says changes reset on reload in a normal load', () => {
    renderBadge();
    expect(screen.getByTestId('sample-data-badge').getAttribute('title')).toBe(
      i18n.t('hub.sample.hint')
    );
  });

  it('says changes are kept only when this load saves them', () => {
    setWorkKept(true);
    renderBadge();
    expect(screen.getByTestId('sample-data-badge').getAttribute('title')).toBe(
      i18n.t('hub.sample.hintKept')
    );
  });

  it('the two hints are different sentences in both languages', () => {
    for (const lng of ['en', 'id']) {
      expect(i18n.t('hub.sample.hint', { lng })).not.toBe(i18n.t('hub.sample.hintKept', { lng }));
    }
  });
});
