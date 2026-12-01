import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorMessage } from '@/components/common/ErrorMessage';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { PagePlaceholder } from '@/components/common/PagePlaceholder';

describe('Common components', () => {
  it('renders LoadingSpinner with accessible status role', () => {
    render(<LoadingSpinner label="Loading workspace..." />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading workspace...');
  });

  it('renders ErrorMessage with alert role', () => {
    render(<ErrorMessage title="Load Failed" message="Please retry." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Load Failed: Please retry.');
  });

  it('renders EmptyState title and description', () => {
    render(<EmptyState title="No Data" description="No focus sessions recorded yet." />);
    expect(screen.getByRole('heading', { name: 'No Data' })).toBeInTheDocument();
    expect(screen.getByText('No focus sessions recorded yet.')).toBeInTheDocument();
  });

  it('renders PagePlaceholder with planned badge', () => {
    render(<PagePlaceholder title="Analytics" description="Planned analytics view." />);
    expect(screen.getByRole('heading', { name: 'Analytics' })).toBeInTheDocument();
    expect(screen.getByText(/Planned for a future development phase/i)).toBeInTheDocument();
  });
});
