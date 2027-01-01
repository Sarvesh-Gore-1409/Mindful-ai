import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { resetDashboardPreview, useDemoAccess, useHydratedAccount } from '../dashboard-access';

export function OpenDemo({
  children = 'Explore Demo',
  secondary = false,
}: {
  children?: ReactNode;
  secondary?: boolean;
}) {
  const navigate = useNavigate();
  const enable = useDemoAccess((state) => state.enable);
  return (
    <button
      className={'landing-btn' + (secondary ? ' secondary' : '')}
      type="button"
      onClick={() => {
        if (useHydratedAccount.getState().email) resetDashboardPreview();
        enable();
        navigate('/dashboard');
      }}
    >
      {children}
    </button>
  );
}
