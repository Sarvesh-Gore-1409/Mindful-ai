import { Link, useNavigate } from 'react-router-dom';
import { accountError, useAccountAccess, useSignOut } from '../account-api';
import { resetDashboardPreview, useDemoAccess } from '../dashboard-access';

export function SessionActions() {
  const { account, availability } = useAccountAccess();
  const signOut = useSignOut();
  const navigate = useNavigate();
  return (
    <div className="action-row">
      {account.data ? (
        <>
          <button
            type="button"
            className="btn-secondary"
            disabled={signOut.isPending}
            onClick={async () => {
              try {
                await signOut.mutateAsync();
                resetDashboardPreview();
                useDemoAccess.getState().disable();
                navigate('/login', { replace: true });
              } catch {
                /* Keep the existing workspace visible until logout succeeds. */
              }
            }}
          >
            {signOut.isPending ? 'Signing out…' : 'Logout'}
          </button>
          {signOut.isError && <p role="alert">{accountError(signOut.error)}</p>}
        </>
      ) : (
        <>
          <span>Demo workspace</span>
          {availability.data && <Link to="/login">Sign In</Link>}
        </>
      )}
    </div>
  );
}
