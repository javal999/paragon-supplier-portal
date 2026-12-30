import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@test/test-utils';
import DatasetStrip from './DatasetStrip';

describe('DatasetStrip', () => {
  it('shows nothing on the normal sample data', () => {
    renderWithProviders(<DatasetStrip />);
    expect(screen.queryByTestId('dataset-strip')).toBeNull();
  });

  it('opens another week, and goes back to the normal data', () => {
    const onOpen = vi.fn();
    renderWithProviders(<DatasetStrip week={5} onOpen={onOpen} />);
    const select = screen.getByRole('combobox');
    expect(select).toHaveValue('5');
    fireEvent.change(select, { target: { value: '9' } });
    expect(onOpen).toHaveBeenLastCalledWith(expect.stringContaining('data=q1-2027&week=9'));
    fireEvent.click(screen.getByRole('button'));
    expect(onOpen).toHaveBeenLastCalledWith(expect.stringContaining('data=default'));
  });
});
