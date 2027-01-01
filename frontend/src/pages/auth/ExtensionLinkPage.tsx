import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { accountError, useAccountAccess, writeWithSession } from '@/features/auth/account-api';

const pairing = z.object({
  success: z.literal(true),
  data: z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }),
});

export function ExtensionLinkPage() {
  const location = useLocation();
  const challenge = location.hash.slice(1);
  const validChallenge = /^[A-Za-z0-9_-]{43}$/.test(challenge);
  const { account } = useAccountAccess();
  const [code, setCode] = useState<{ value: string; owner: string; challenge: string }>();
  const [pending, setPending] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const email = account.data?.email;
  const issued = code?.owner === email && code?.challenge === challenge ? code?.value : undefined;
  const perform = async (action: 'pair' | 'revoke') => {
    if (!email) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      const response = await writeWithSession('/auth/extension/' + action, {
        accountEmail: email,
        ...(action === 'pair' ? { challenge } : {}),
      });
      if (action === 'pair')
        setCode({ value: pairing.parse(response.data).data.code, owner: email, challenge });
      else {
        setCode(undefined);
        setConfirmRevoke(false);
        setNotice('All browser extension connections were revoked.');
      }
    } catch (failure) {
      setError(accountError(failure));
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="peach-workspace">
      <section className="panel stack mx-auto my-10 max-w-xl" aria-labelledby="extension-title">
        <h1 id="extension-title">MindfulStep browser extension</h1>
        {account.isFetching && !email && <p role="status">Checking your sign-in…</p>}
        {!email && (
          <>
            <p>Sign in to MindfulStep to connect this browser or revoke an existing connection.</p>
            <div className="workspace-actions">
              <Link className="btn-primary" to="/login" target="_blank" rel="noreferrer">
                Open sign-in
              </Link>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void account.refetch()}
              >
                Check sign-in
              </button>
            </div>
          </>
        )}
        {email && (
          <>
            <p>Signed in as {email}.</p>
            {validChallenge ? (
              <>
                <p>
                  Approve only if you started the connection in the MindfulStep extension on this
                  browser.
                </p>
                <button
                  type="button"
                  className="btn-primary self-start"
                  disabled={pending || Boolean(issued)}
                  onClick={() => void perform('pair')}
                >
                  Approve browser connection
                </button>
                {issued && (
                  <>
                    <label className="field">
                      One-time pairing code
                      <input
                        readOnly
                        value={issued}
                        onFocus={(event) => event.currentTarget.select()}
                      />
                    </label>
                    <p>
                      Copy this code into the extension settings within five minutes. Monitoring
                      starts only after you enable it there.
                    </p>
                  </>
                )}
              </>
            ) : (
              <p>
                To link a browser, open the extension settings and choose{' '}
                <strong>Connect account</strong>.
              </p>
            )}
            {confirmRevoke ? (
              <div className="stack">
                <p>Disconnect all browser extensions linked to this account?</p>
                <div className="workspace-actions">
                  <button
                    className="btn-primary"
                    type="button"
                    disabled={pending}
                    onClick={() => void perform('revoke')}
                  >
                    Revoke all connections
                  </button>
                  <button
                    className="btn-secondary"
                    type="button"
                    disabled={pending}
                    onClick={() => setConfirmRevoke(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="btn-secondary self-start"
                type="button"
                disabled={pending}
                onClick={() => setConfirmRevoke(true)}
              >
                Manage revocation
              </button>
            )}
          </>
        )}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
        <Link to="/dashboard">Back to dashboard</Link>
      </section>
    </main>
  );
}
